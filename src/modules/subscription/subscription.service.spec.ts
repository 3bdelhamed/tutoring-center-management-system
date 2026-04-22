import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SubscriptionService } from './subscription.service';
import { Subscription } from './entities/subscription.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';

describe('SubscriptionService', () => {
  let service: SubscriptionService;
  let subscriptionRepo: jest.Mocked<any>;
  let enrollmentRepo: jest.Mocked<any>;
  let dataSource: any;

  beforeEach(async () => {
    subscriptionRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest
        .fn()
        .mockImplementation((d) => Promise.resolve({ id: 's1', ...d })),
      increment: jest.fn(),
      update: jest.fn(),
    };
    enrollmentRepo = { findOne: jest.fn() };
    dataSource = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        {
          provide: getRepositoryToken(Subscription),
          useValue: subscriptionRepo,
        },
        { provide: getRepositoryToken(Enrollment), useValue: enrollmentRepo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<SubscriptionService>(SubscriptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
