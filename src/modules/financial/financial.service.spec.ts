import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { FinancialService } from './financial.service';
import { TeacherFinancial } from './entities/teacher-financial.entity';
import { Withdrawal } from './entities/withdrawal.entity';
import { Safe } from './entities/safe.entity';
import { Payment } from '../payment/entities/payment.entity';

describe('FinancialService', () => {
  let service: FinancialService;
  let tfRepo: jest.Mocked<any>;
  let withdrawalRepo: jest.Mocked<any>;
  let safeRepo: jest.Mocked<any>;
  let paymentRepo: jest.Mocked<any>;

  beforeEach(async () => {
    tfRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn(),
      increment: jest.fn(),
    };
    withdrawalRepo = {
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn(),
    };
    safeRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest.fn(),
    };
    paymentRepo = { createQueryBuilder: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialService,
        { provide: getRepositoryToken(TeacherFinancial), useValue: tfRepo },
        { provide: getRepositoryToken(Withdrawal), useValue: withdrawalRepo },
        { provide: getRepositoryToken(Safe), useValue: safeRepo },
        { provide: getRepositoryToken(Payment), useValue: paymentRepo },
      ],
    }).compile();

    service = module.get<FinancialService>(FinancialService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
