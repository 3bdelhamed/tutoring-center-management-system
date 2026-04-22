import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Subscription, SubscriptionStatus } from './entities/subscription.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/entities/enrollment.entity';

@Injectable()
export class SubscriptionService {
  constructor(
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
    @InjectRepository(Enrollment)
    private enrollmentRepository: Repository<Enrollment>,
    private dataSource: DataSource,
  ) {}

  async createSubscription(data: {
    enrollmentId: string;
    month: number;
    year: number;
    requiredAmount: number;
    graceDays: number;
    graceDeadline: string;
  }): Promise<Subscription> {
    const subscription = this.subscriptionRepository.create({
      enrollmentId: data.enrollmentId,
      month: data.month,
      year: data.year,
      requiredAmount: data.requiredAmount,
      graceDays: data.graceDays,
      graceDeadline: data.graceDeadline,
      paidAmount: 0,
      status: SubscriptionStatus.NOT_STARTED,
    });

    return this.subscriptionRepository.save(subscription);
  }

  async findById(id: string): Promise<Subscription> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { id },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    return subscription;
  }

  async findByEnrollmentAndPeriod(
    enrollmentId: string,
    month: number,
    year: number,
  ): Promise<Subscription | null> {
    return this.subscriptionRepository.findOne({
      where: { enrollmentId, month, year },
    });
  }

  async findOrCreateForCurrentMonth(enrollmentId: string): Promise<Subscription> {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const existing = await this.findByEnrollmentAndPeriod(enrollmentId, month, year);
    if (existing) {
      return existing;
    }

    // Fetch enrollment with grade pricing
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id: enrollmentId },
      relations: ['gradePricing'],
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    // Calculate grace deadline
    const firstOfMonth = new Date(year, month - 1, 1);
    const graceDeadline = new Date(firstOfMonth);
    graceDeadline.setDate(graceDeadline.getDate() + enrollment.gradePricing.graceDays);
    
    // If enrolled mid-month, use enrolled date as base
    const enrolledDate = new Date(enrollment.enrolledAt);
    if (enrolledDate > firstOfMonth) {
      graceDeadline.setTime(enrolledDate.getTime());
      graceDeadline.setDate(graceDeadline.getDate() + enrollment.gradePricing.graceDays);
    }

    return this.createSubscription({
      enrollmentId,
      month,
      year,
      requiredAmount: Number(enrollment.gradePricing.price),
      graceDays: enrollment.gradePricing.graceDays,
      graceDeadline: graceDeadline.toISOString().split('T')[0],
    });
  }

  async incrementPaid(subscriptionId: string, amount: number): Promise<void> {
    await this.subscriptionRepository.increment(
      { id: subscriptionId },
      'paidAmount',
      amount,
    );
  }

  async updateStatus(subscriptionId: string, status: SubscriptionStatus): Promise<void> {
    await this.subscriptionRepository.update(
      { id: subscriptionId },
      { status },
    );
  }

  async cancelByEnrollment(enrollmentId: string): Promise<void> {
    await this.subscriptionRepository.update(
      {
        enrollmentId,
        status: SubscriptionStatus.NOT_STARTED,
      },
      { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date() },
    );
  }

  async listActiveForMonth(month: number, year: number): Promise<Subscription[]> {
    return this.subscriptionRepository.find({
      where: {
        month,
        year,
        status: SubscriptionStatus.ACTIVE,
      },
      relations: ['enrollment', 'enrollment.student', 'enrollment.course'],
    });
  }

  async getWithLock(subscriptionId: string, manager: any): Promise<Subscription> {
    return manager.findOne(Subscription, {
      where: { id: subscriptionId },
      lock: { mode: 'pessimistic_write' },
    });
  }
}