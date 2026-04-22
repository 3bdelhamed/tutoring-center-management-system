import { Test, TestingModule } from '@nestjs/testing';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { PaymentOrchestrator } from './orchestrators/payment.orchestrator';

describe('PaymentController', () => {
  let controller: PaymentController;
  let paymentService: jest.Mocked<any>;
  let paymentOrchestrator: jest.Mocked<any>;

  beforeEach(async () => {
    paymentService = { listByEnrollment: jest.fn() };
    paymentOrchestrator = { processPayments: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentController],
      providers: [
        { provide: PaymentService, useValue: paymentService },
        { provide: PaymentOrchestrator, useValue: paymentOrchestrator },
      ],
    }).compile();

    controller = module.get<PaymentController>(PaymentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
