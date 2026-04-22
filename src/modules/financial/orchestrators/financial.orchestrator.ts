import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { FinancialService } from '../financial.service';
import {
  InvalidAmountError,
  InsufficientBalanceError,
} from '../../../common/exceptions/business.exceptions';
import { TeacherFinancial } from '../entities/teacher-financial.entity';
import { Withdrawal } from '../entities/withdrawal.entity';
import { Safe } from '../entities/safe.entity';

@Injectable()
export class FinancialOrchestrator {
  constructor(
    private financialService: FinancialService,
    private dataSource: DataSource,
  ) {}

  async processWithdrawal(
    teacherId: string,
    amount: number,
    adminId: string,
    note?: string,
  ) {
    // STEP 1 — Load Teacher Financial
    const tf = await this.financialService.getTeacherFinancial(teacherId);
    const teacherBalance = Number(tf.totalEarned) - Number(tf.totalWithdrawn);

    // STEP 2 — Validate Amount
    if (amount <= 0) {
      throw new InvalidAmountError('Amount must be greater than 0');
    }
    if (amount > teacherBalance) {
      throw new InsufficientBalanceError(teacherBalance);
    }

    // STEP 3 — Execute (WITHIN TRANSACTION)
    const result = await this.dataSource.transaction(async (manager) => {
      // Lock teacher financial
      const lockedTf = await manager.findOne(TeacherFinancial, {
        where: { teacherId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedTf) {
        throw new Error('Teacher financial record not found');
      }

      // Re-validate balance
      const currentBalance = Number(lockedTf.totalEarned) - Number(lockedTf.totalWithdrawn);
      if (amount > currentBalance) {
        throw new InsufficientBalanceError(currentBalance);
      }

      // Record withdrawal
      const withdrawal = manager.create(Withdrawal, {
        teacherId,
        amount,
        recordedById: adminId,
        withdrawnAt: new Date(),
        note: note || undefined,
      });
      const savedWithdrawal = await manager.save(withdrawal);

      // Update teacher withdrawn
      lockedTf.totalWithdrawn = Number(lockedTf.totalWithdrawn) + amount;
      await manager.save(lockedTf);

      // Update safe
      const safe = await manager.findOne(Safe, {
        where: {},
        lock: { mode: 'pessimistic_write' },
      });

      if (!safe) {
        throw new Error('Safe record not found');
      }

      safe.totalWithdrawn = Number(safe.totalWithdrawn) + amount;
      await manager.save(safe);

      return {
        withdrawalId: savedWithdrawal.id,
        teacherId,
        amount,
        teacherBalanceAfter: Number(lockedTf.totalEarned) - Number(lockedTf.totalWithdrawn),
        safeBalanceAfter: Number(safe.totalCollected) - Number(safe.totalWithdrawn),
        withdrawnAt: savedWithdrawal.withdrawnAt,
      };
    });

    // STEP 4 — Return
    return result;
  }
}