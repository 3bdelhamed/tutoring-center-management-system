import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentController } from './enrollment.controller';
import { EnrollmentService } from './enrollment.service';

describe('EnrollmentController', () => {
  let controller: EnrollmentController;
  let enrollmentService: jest.Mocked<any>;

  beforeEach(async () => {
    enrollmentService = {
      create: jest.fn(),
      findWithSubscription: jest.fn(),
      listByStudent: jest.fn(),
      listByCourse: jest.fn(),
      cancelEnrollment: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnrollmentController],
      providers: [{ provide: EnrollmentService, useValue: enrollmentService }],
    }).compile();

    controller = module.get<EnrollmentController>(EnrollmentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
