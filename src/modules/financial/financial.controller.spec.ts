import { Test, TestingModule } from '@nestjs/testing';
import { FinancialController } from './financial.controller';
import { FinancialService } from './financial.service';
import { FinancialOrchestrator } from './orchestrators/financial.orchestrator';

describe('FinancialController', () => {
  let controller: FinancialController;
  let financialService: jest.Mocked<any>;
  let financialOrchestrator: jest.Mocked<any>;

  beforeEach(async () => {
    financialService = {
      getTeacherFinancial: jest.fn(),
      getSafe: jest.fn(),
      getDailySummary: jest.fn(),
      getSafeBalance: jest.fn(),
    };
    financialOrchestrator = { processWithdrawal: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialController],
      providers: [
        { provide: FinancialService, useValue: financialService },
        { provide: FinancialOrchestrator, useValue: financialOrchestrator },
      ],
    }).compile();

    controller = module.get<FinancialController>(FinancialController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
