import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { PaymentOrchestrator } from './payment.orchestrator';
import { EnrollmentService } from '../../enrollment/enrollment.service';
import { SubscriptionService } from '../../subscription/subscription.service';
import { PaymentService } from '../payment.service';
import { FinancialService } from '../../financial/financial.service';
import {
  InvalidEnrollmentError,
  InvalidAmountError,
} from '../../../common/exceptions/business.exceptions';
import { EnrollmentStatus } from '../../enrollment/entities/enrollment.entity';
import { SubscriptionStatus } from '../../subscription/entities/subscription.entity';

describe('PaymentOrchestrator', () => {
  let orchestrator: PaymentOrchestrator;
  let dataSource: { transaction: jest.Mock };

  const mockEnrollment = {
    id: 'enr-1',
    status: EnrollmentStatus.ACTIVE,
    course: { teacherId: 'teacher-1' },
    gradePricing: { price: 500, graceDays: 5, centerSharePercent: 30 },
  };

  const mockSubscription = {
    id: 'sub-1',
    enrollmentId: 'enr-1',
    paidAmount: 0,
    requiredAmount: 500,
    graceDeadline: '2099-12-31',
    status: SubscriptionStatus.NOT_STARTED,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentOrchestrator,
        { provide: EnrollmentService, useValue: {} },
        { provide: SubscriptionService, useValue: {} },
        { provide: PaymentService, useValue: {} },
        { provide: FinancialService, useValue: {} },
        { provide: DataSource, useValue: { transaction: jest.fn() } },
      ],
    }).compile();

    orchestrator = module.get<PaymentOrchestrator>(PaymentOrchestrator);
    dataSource = module.get(DataSource);
  });

  it('Single payment sets subscription to ACTIVE', async () => {
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockEnrollment)
        .mockResolvedValueOnce(mockSubscription)
        .mockResolvedValueOnce({
          teacherId: 'teacher-1',
          totalEarned: 0,
          totalWithdrawn: 0,
        })
        .mockResolvedValueOnce({ totalCollected: 0, totalWithdrawn: 0 }),
      create: jest.fn().mockImplementation((_, data) => data),
      save: jest.fn().mockImplementation(async (entity) => {
        if (entity.paidAmount !== undefined) {
          mockSubscription.paidAmount = entity.paidAmount;
          mockSubscription.status = entity.status;
        }
        return entity;
      }),
    };

    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    const result = await orchestrator.processPayments(
      [{ enrollmentId: 'enr-1', amount: 500 }],
      'admin-1',
    );

    expect(result.receipts[0].amountPaid).toBe(500);
    expect(result.receipts[0].teacherShare).toBe(350);
    expect(result.receipts[0].centerShare).toBe(150);
    expect(result.receipts[0].newSubscriptionStatus).toBe(
      SubscriptionStatus.ACTIVE,
    );
  });

  it('Overpayment -> capped, excess discarded', async () => {
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(mockEnrollment)
        .mockResolvedValueOnce({ ...mockSubscription, paidAmount: 400 })
        .mockResolvedValueOnce({
          teacherId: 'teacher-1',
          totalEarned: 0,
          totalWithdrawn: 0,
        })
        .mockResolvedValueOnce({ totalCollected: 0, totalWithdrawn: 0 }),
      create: jest.fn().mockImplementation((_, data) => data),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };

    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    const result = await orchestrator.processPayments(
      [{ enrollmentId: 'enr-1', amount: 500 }],
      'admin-1',
    );

    expect(result.receipts[0].amountPaid).toBe(100);
    expect(result.receipts[0].teacherShare).toBe(70);
  });

  it('Payment on cancelled enrollment -> error', async () => {
    const cancelledEnrollment = {
      ...mockEnrollment,
      status: EnrollmentStatus.CANCELLED,
    };
    const mockManager = {
      findOne: jest.fn().mockResolvedValueOnce(cancelledEnrollment),
    };
    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    await expect(
      orchestrator.processPayments(
        [{ enrollmentId: 'enr-1', amount: 500 }],
        'admin-1',
      ),
    ).rejects.toThrow(InvalidEnrollmentError);
  });
});
