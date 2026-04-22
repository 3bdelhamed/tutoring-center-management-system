import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { FinancialOrchestrator } from './financial.orchestrator';
import { FinancialService } from '../financial.service';
import {
  InsufficientBalanceError,
  InvalidAmountError,
} from '../../../common/exceptions/business.exceptions';

describe('FinancialOrchestrator', () => {
  let orchestrator: FinancialOrchestrator;
  let financialService: jest.Mocked<any>;
  let dataSource: { transaction: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialOrchestrator,
        {
          provide: FinancialService,
          useValue: {
            getTeacherFinancial: jest.fn().mockResolvedValue({
              id: 'tf-1',
              teacherId: 'teacher-1',
              totalEarned: 5000,
              totalWithdrawn: 2000,
            }),
          },
        },
        { provide: DataSource, useValue: { transaction: jest.fn() } },
      ],
    }).compile();

    orchestrator = module.get<FinancialOrchestrator>(FinancialOrchestrator);
    financialService = module.get(FinancialService);
    dataSource = module.get(DataSource);
  });

  it('Scenario C: Teacher withdraws accumulated balance', async () => {
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'tf-1',
          teacherId: 'teacher-1',
          totalEarned: 5000,
          totalWithdrawn: 2000,
        })
        .mockResolvedValueOnce({
          id: 'safe-1',
          totalCollected: 50000,
          totalWithdrawn: 10000,
        }),
      create: jest
        .fn()
        .mockImplementation((_, data) => ({ id: 'w-1', ...data })),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };

    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    const result = await orchestrator.processWithdrawal(
      'teacher-1',
      3000,
      'admin-1',
      'Monthly payout',
    );

    expect(result.amount).toBe(3000);
    expect(result.teacherBalanceAfter).toBe(0); // 5000 - (2000 + 3000)
    expect(result.safeBalanceAfter).toBe(37000); // 50000 - (10000 + 3000)
  });

  it('Teacher withdraws more than balance -> rejected', async () => {
    await expect(
      orchestrator.processWithdrawal('teacher-1', 4000, 'admin-1'),
    ).rejects.toThrow(InsufficientBalanceError);
  });

  it('Withdrawal amount <= 0 -> rejected', async () => {
    await expect(
      orchestrator.processWithdrawal('teacher-1', 0, 'admin-1'),
    ).rejects.toThrow(InvalidAmountError);
  });

  it('Scenario E (Simulated): Concurrent withdrawal prevented by lock re-validation', async () => {
    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'tf-1',
          teacherId: 'teacher-1',
          totalEarned: 5000,
          totalWithdrawn: 4500,
        })
        .mockResolvedValueOnce({
          id: 'safe-1',
          totalCollected: 50000,
          totalWithdrawn: 10000,
        }),
      create: jest.fn(),
      save: jest.fn(),
    };

    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    await expect(
      orchestrator.processWithdrawal('teacher-1', 3000, 'admin-1'),
    ).rejects.toThrow(InsufficientBalanceError);
    expect(mockManager.create).not.toHaveBeenCalled();
    expect(mockManager.save).not.toHaveBeenCalled();
  });
});
