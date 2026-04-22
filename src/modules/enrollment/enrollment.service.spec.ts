import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';
import { User, UserStatus } from '../users/entities/user.entity';
import { Subscription } from '../subscription/entities/subscription.entity';

describe('EnrollmentService', () => {
  let service: EnrollmentService;
  let enrollmentRepo: jest.Mocked<any>;
  let userRepo: jest.Mocked<any>;
  let subscriptionRepo: jest.Mocked<any>;

  beforeEach(async () => {
    enrollmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest
        .fn()
        .mockImplementation((d) => Promise.resolve({ id: 'e1', ...d })),
    };
    userRepo = { findOne: jest.fn() };
    subscriptionRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentService,
        { provide: getRepositoryToken(Enrollment), useValue: enrollmentRepo },
        { provide: getRepositoryToken(User), useValue: userRepo },
        {
          provide: getRepositoryToken(Subscription),
          useValue: subscriptionRepo,
        },
      ],
    }).compile();

    service = module.get<EnrollmentService>(EnrollmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('create should throw if student not found', async () => {
    userRepo.findOne.mockResolvedValue(null);
    await expect(
      service.create({ studentId: 's1', courseId: 'c1', gradePricingId: 'g1' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('create should throw if student banned', async () => {
    userRepo.findOne.mockResolvedValue({ status: UserStatus.BANNED });
    await expect(
      service.create({ studentId: 's1', courseId: 'c1', gradePricingId: 'g1' }),
    ).rejects.toThrow(ConflictException);
  });
});
