import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EnrollmentService } from '../../enrollment/enrollment.service';
import { SubscriptionService } from '../../subscription/subscription.service';
import { AttendanceService } from '../attendance.service';
import {
  calculateStatus,
  canEnter,
} from '../../subscription/subscription-status.engine';
import {
  InvalidEnrollmentError,
  DuplicateAttendanceError,
  AccessDeniedError,
  OverrideReasonRequiredError,
} from '../../../common/exceptions/business.exceptions';
import {
  SYSTEM_USER_ID,
  isValidUuid,
} from '../../../common/constants/system-user.constant';
import { EnrollmentStatus } from '../../enrollment/entities/enrollment.entity';
import { Subscription } from '../../subscription/entities/subscription.entity';
import { Attendance } from '../entities/attendance.entity';

@Injectable()
export class EntryOrchestrator {
  constructor(
    private enrollmentService: EnrollmentService,
    private subscriptionService: SubscriptionService,
    private attendanceService: AttendanceService,
    private dataSource: DataSource,
  ) {}

  async processEntry(
    enrollmentId: string,
    scannedBy: string,
    isOverride: boolean,
    overrideReason: string | null,
  ) {
    // STEP 1 — Validate Enrollment
    const enrollment = await this.enrollmentService.findById(enrollmentId);
    if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new InvalidEnrollmentError();
    }

    // STEP 2 — Prevent Duplicate
    const today = new Date().toISOString().split('T')[0];
    const existing = await this.attendanceService.findByEnrollmentAndDate(
      enrollmentId,
      today,
    );
    if (existing) {
      throw new DuplicateAttendanceError();
    }

    // STEP 3 — Fetch or Create Subscription
    const subscription =
      await this.subscriptionService.findOrCreateForCurrentMonth(enrollmentId);

    // STEP 4 — Check attendance for status calculation
    const hasAny = await this.attendanceService.hasAnyAttendance(
      subscription.id,
    );

    // STEP 5 & 6 — Calculate Status and Access Decision
    const subscriptionData = {
      status: subscription.status,
      paidAmount: Number(subscription.paidAmount),
      requiredAmount: Number(subscription.requiredAmount),
      graceDeadline: subscription.graceDeadline,
    };
    const newStatus = calculateStatus(subscriptionData, today, {
      hasAttendance: hasAny,
    });
    const allowEntry = canEnter(subscriptionData, today);

    if (!allowEntry && !isOverride) {
      throw new AccessDeniedError(newStatus, subscription.graceDeadline);
    }
    if (!allowEntry && isOverride) {
      if (!overrideReason || overrideReason.trim() === '') {
        throw new OverrideReasonRequiredError();
      }
    }

    const recordedById = isValidUuid(scannedBy) ? scannedBy : SYSTEM_USER_ID;

    // STEP 7 & 8 — Record Attendance and Update Status (WITHIN TRANSACTION)
    const result = await this.dataSource.transaction(async (manager) => {
      // Re-check duplicate within transaction
      const duplicateCheck = await manager.findOne(Attendance, {
        where: { enrollmentId, attendedAt: today },
      });
      if (duplicateCheck) {
        throw new DuplicateAttendanceError();
      }

      // Lock subscription
      const lockedSubscription = await manager.findOne(Subscription, {
        where: { id: subscription.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lockedSubscription) {
        throw new Error('Subscription not found during transaction');
      }

      // Record attendance
      const attendance = manager.create(Attendance, {
        enrollmentId,
        subscriptionId: subscription.id,
        attendedAt: today,
        isOverride: isOverride && !allowEntry,
        overrideReason:
          isOverride && !allowEntry ? (overrideReason ?? undefined) : undefined,
        recordedById,
      });
      const savedAttendance = await manager.save(attendance);

      // Recalculate status with new attendance
      const updatedSubscriptionData = {
        status: lockedSubscription.status,
        paidAmount: Number(lockedSubscription.paidAmount),
        requiredAmount: Number(lockedSubscription.requiredAmount),
        graceDeadline: lockedSubscription.graceDeadline,
      };
      const finalStatus = calculateStatus(updatedSubscriptionData, today, {
        hasAttendance: true,
      });

      // Update subscription status
      await manager.update(
        Subscription,
        { id: subscription.id },
        { status: finalStatus },
      );

      return {
        allowed: true,
        status: finalStatus,
        overridden: isOverride && !allowEntry,
        attendanceId: savedAttendance.id,
      };
    });

    return result;
  }
}
