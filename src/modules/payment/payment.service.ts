import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from './entities/payment.entity';

@Injectable()
export class PaymentService {
  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
  ) {}

  async recordPayment(data: {
    enrollmentId: string;
    subscriptionId: string;
    amount: number;
    teacherShare: number;
    centerShare: number;
    recordedById: string;
    paidAt: Date;
  }): Promise<Payment> {
    const payment = this.paymentRepository.create(data);
    return this.paymentRepository.save(payment);
  }

  async listByEnrollment(enrollmentId: string): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: { enrollmentId },
      order: { paidAt: 'DESC' },
    });
  }

  async listBySubscription(subscriptionId: string): Promise<Payment[]> {
    return this.paymentRepository.find({
      where: { subscriptionId },
      order: { paidAt: 'DESC' },
    });
  }

  async sumPaidBySubscription(subscriptionId: string): Promise<number> {
    const result = await this.paymentRepository
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'total')
      .where('p.subscriptionId = :subscriptionId', { subscriptionId })
      .getRawOne();
    return Number(result.total);
  }
}