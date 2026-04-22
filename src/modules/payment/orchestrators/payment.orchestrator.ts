import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EnrollmentService } from '../../enrollment/enrollment.service';
import { SubscriptionService } from '../../subscription/subscription.service';
import { PaymentService } from '../payment.service';
import { FinancialService } from '../../financial/financial.service';
import { calculateStatus } from '../../subscription/subscription-status.engine';
import {
  InvalidEnrollmentError,
  InvalidAmountError,
} from '../../../common/exceptions/business.exceptions';
import {
  SYSTEM_USER_ID,
  isValidUuid,
} from '../../../common/constants/system-user.constant';
import { Enrollment } from '../../enrollment/entities/enrollment.entity';
import { EnrollmentStatus } from '../../enrollment/entities/enrollment.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../subscription/entities/subscription.entity';
import { Payment } from '../entities/payment.entity';
import { TeacherFinancial } from '../../financial/entities/teacher-financial.entity';
import { Safe } from '../../financial/entities/safe.entity';

interface PaymentItem {
  enrollmentId: string;
  amount: number;
}

export interface Receipt {
  enrollmentId: string;
  subscriptionId: string;
  amountPaid: number;
  teacherShare: number;
  centerShare: number;
  newSubscriptionStatus: string;
  paidAt: Date;
  message?: string;
}

@Injectable()
export class PaymentOrchestrator {
  constructor(
    private enrollmentService: EnrollmentService,
    private subscriptionService: SubscriptionService,
    private paymentService: PaymentService,
    private financialService: FinancialService,
    private dataSource: DataSource,
  ) {}

  async processPayments(payments: PaymentItem[], recordedBy: string) {
    // Validate recordedBy is a proper UUID, fallback to system user for tests/background jobs
    const recordedById = isValidUuid(recordedBy) ? recordedBy : SYSTEM_USER_ID;

    const receipts: Receipt[] = [];

    await this.dataSource.transaction(async (manager) => {
      for (const item of payments) {
        // STEP 1 — Validate Enrollment
        const enrollment = await manager.findOne(Enrollment, {
          where: { id: item.enrollmentId },
          relations: ['course', 'gradePricing'],
        });
        if (!enrollment || enrollment.status === EnrollmentStatus.CANCELLED) {
          throw new InvalidEnrollmentError();
        }

        // STEP 2 — Find or Create Subscription
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        let subscription = await manager.findOne(Subscription, {
          where: {
            enrollmentId: item.enrollmentId,
            month: currentMonth,
            year: currentYear,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!subscription) {
          const firstOfMonth = new Date(currentYear, now.getMonth(), 1);
          const graceDeadline = new Date(firstOfMonth);
          graceDeadline.setDate(
            graceDeadline.getDate() + enrollment.gradePricing.graceDays,
          );

          // If enrolled mid-month, adjust grace deadline based on enrollment date
          const enrolledDate = new Date(enrollment.enrolledAt);
          if (enrolledDate > firstOfMonth) {
            graceDeadline.setTime(enrolledDate.getTime());
            graceDeadline.setDate(
              graceDeadline.getDate() + enrollment.gradePricing.graceDays,
            );
          }

          subscription = manager.create(Subscription, {
            enrollmentId: item.enrollmentId,
            month: currentMonth,
            year: currentYear,
            requiredAmount: Number(enrollment.gradePricing.price),
            graceDays: enrollment.gradePricing.graceDays,
            graceDeadline: graceDeadline.toISOString().split('T')[0],
            paidAmount: 0,
            status: SubscriptionStatus.NOT_STARTED,
          });
          subscription = await manager.save(subscription);
        }

        // STEP 3 — Validate Amount & Calculate Effective
        if (item.amount <= 0) {
          throw new InvalidAmountError('Amount must be greater than 0');
        }
        const remaining =
          Number(subscription.requiredAmount) - Number(subscription.paidAmount);
        const effectiveAmount = Math.min(item.amount, remaining);
        if (effectiveAmount <= 0) {
          receipts.push({
            enrollmentId: item.enrollmentId,
            subscriptionId: subscription.id,
            amountPaid: 0,
            teacherShare: 0,
            centerShare: 0,
            newSubscriptionStatus: subscription.status,
            paidAt: new Date(),
            message: 'Subscription already fully paid',
          });
          continue;
        }

        // STEP 4 — Compute Split
        const centerSharePercent = Number(
          enrollment.gradePricing.centerSharePercent,
        );
        const teacherShare = effectiveAmount * (1 - centerSharePercent / 100);
        const centerShare = effectiveAmount * (centerSharePercent / 100);

        // STEP 5 — Record Payment
        const payment = manager.create(Payment, {
          enrollmentId: item.enrollmentId,
          subscriptionId: subscription.id,
          amount: effectiveAmount,
          teacherShare,
          centerShare,
          recordedById,
          paidAt: new Date(),
        });
        await manager.save(payment);

        // STEP 6 — Update Subscription Paid Amount
        subscription.paidAmount =
          Number(subscription.paidAmount) + effectiveAmount;
        await manager.save(subscription);

        // STEP 7 — Recalculate Status
        const today = new Date().toISOString().split('T')[0];
        const newStatus = calculateStatus(
          {
            status: subscription.status,
            paidAmount: Number(subscription.paidAmount),
            requiredAmount: Number(subscription.requiredAmount),
            graceDeadline: subscription.graceDeadline,
          },
          today,
        );
        subscription.status = newStatus;
        await manager.save(subscription);

        // STEP 8 — Financial Settlement
        const teacherId = enrollment.course.teacherId;

        // Update teacher earned
        let teacherFinancial = await manager.findOne(TeacherFinancial, {
          where: { teacherId },
        });
        if (!teacherFinancial) {
          teacherFinancial = manager.create(TeacherFinancial, {
            teacherId,
            totalEarned: 0,
            totalWithdrawn: 0,
          });
          teacherFinancial = await manager.save(teacherFinancial);
        }
        teacherFinancial.totalEarned =
          Number(teacherFinancial.totalEarned) + teacherShare;
        await manager.save(teacherFinancial);

        // Update safe
        let safe = await manager.findOne(Safe, {
          where: {},
        });
        if (!safe) {
          safe = manager.create(Safe, {
            totalCollected: 0,
            totalWithdrawn: 0,
          });
          safe = await manager.save(safe);
        }
        safe.totalCollected = Number(safe.totalCollected) + effectiveAmount;
        await manager.save(safe);

        receipts.push({
          enrollmentId: item.enrollmentId,
          subscriptionId: subscription.id,
          amountPaid: effectiveAmount,
          teacherShare: Math.round(teacherShare * 100) / 100,
          centerShare: Math.round(centerShare * 100) / 100,
          newSubscriptionStatus: newStatus,
          paidAt: new Date(),
        });
      }
    });

    return { receipts };
  }
}
