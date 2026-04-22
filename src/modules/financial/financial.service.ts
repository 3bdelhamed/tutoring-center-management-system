import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TeacherFinancial } from './entities/teacher-financial.entity';
import { Withdrawal } from './entities/withdrawal.entity';
import { Safe } from './entities/safe.entity';
import { Payment } from '../payment/entities/payment.entity';

@Injectable()
export class FinancialService {
  constructor(
    @InjectRepository(TeacherFinancial)
    private teacherFinancialRepository: Repository<TeacherFinancial>,
    @InjectRepository(Withdrawal)
    private withdrawalRepository: Repository<Withdrawal>,
    @InjectRepository(Safe)
    private safeRepository: Repository<Safe>,
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
  ) {}

  async incrementTeacherEarned(teacherId: string, amount: number): Promise<void> {
    await this.teacherFinancialRepository.increment(
      { teacherId },
      'totalEarned',
      amount,
    );
  }

  async incrementTeacherWithdrawn(teacherId: string, amount: number): Promise<void> {
    await this.teacherFinancialRepository.increment(
      { teacherId },
      'totalWithdrawn',
      amount,
    );
  }

  async getTeacherFinancial(teacherId: string): Promise<TeacherFinancial> {
    let tf = await this.teacherFinancialRepository.findOne({
      where: { teacherId },
    });

    if (!tf) {
      tf = this.teacherFinancialRepository.create({
        teacherId,
        totalEarned: 0,
        totalWithdrawn: 0,
      });
      tf = await this.teacherFinancialRepository.save(tf);
    }

    return tf;
  }

  async getTeacherBalance(teacherId: string): Promise<number> {
    const tf = await this.getTeacherFinancial(teacherId);
    return Number(tf.totalEarned) - Number(tf.totalWithdrawn);
  }

  async recordWithdrawal(data: {
    teacherId: string;
    amount: number;
    recordedById: string;
    withdrawnAt: Date;
    note?: string | null;
  }): Promise<Withdrawal> {
    const withdrawal = this.withdrawalRepository.create({
      teacherId: data.teacherId,
      amount: data.amount,
      recordedById: data.recordedById,
      withdrawnAt: data.withdrawnAt,
      note: data.note ?? undefined,
    });
    return this.withdrawalRepository.save(withdrawal);
  }

  async incrementSafeCollected(amount: number): Promise<void> {
    const safe = await this.getSafe();
    safe.totalCollected = Number(safe.totalCollected) + amount;
    await this.safeRepository.save(safe);
  }

  async incrementSafeWithdrawn(amount: number): Promise<void> {
    const safe = await this.getSafe();
    safe.totalWithdrawn = Number(safe.totalWithdrawn) + amount;
    await this.safeRepository.save(safe);
  }

  async getSafe(): Promise<Safe> {
    let safe = await this.safeRepository.findOne({
      where: {},
      order: { updatedAt: 'DESC' },
    });

    if (!safe) {
      safe = this.safeRepository.create({
        totalCollected: 0,
        totalWithdrawn: 0,
      });
      safe = await this.safeRepository.save(safe);
    }

    return safe;
  }

  async getSafeBalance(): Promise<number> {
    const safe = await this.getSafe();
    return Number(safe.totalCollected) - Number(safe.totalWithdrawn);
  }

  async getDailySummary(date: string): Promise<{
    totalCollected: number;
    totalWithdrawn: number;
    paymentCount: number;
  }> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const paymentResult = await this.paymentRepository
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'total')
      .addSelect('COUNT(*)', 'count')
      .where('p.paidAt BETWEEN :start AND :end', {
        start: startOfDay,
        end: endOfDay,
      })
      .getRawOne();

    const withdrawalResult = await this.withdrawalRepository
      .createQueryBuilder('w')
      .select('COALESCE(SUM(w.amount), 0)', 'total')
      .where('w.withdrawnAt BETWEEN :start AND :end', {
        start: startOfDay,
        end: endOfDay,
      })
      .getRawOne();

    return {
      totalCollected: Number(paymentResult?.total || 0),
      totalWithdrawn: Number(withdrawalResult?.total || 0),
      paymentCount: Number(paymentResult?.count || 0),
    };
  }

  async getTeacherFinancialWithLock(teacherId: string, manager: any): Promise<TeacherFinancial> {
    let tf = await manager.findOne(TeacherFinancial, {
      where: { teacherId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!tf) {
      tf = manager.create(TeacherFinancial, {
        teacherId,
        totalEarned: 0,
        totalWithdrawn: 0,
      });
      tf = await manager.save(tf);
    }

    return tf;
  }
}