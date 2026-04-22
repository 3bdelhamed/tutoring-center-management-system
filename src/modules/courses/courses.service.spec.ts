import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { Course } from './entities/course.entity';
import { GradePricing } from './entities/grade-pricing.entity';

import { CreateGradePricingData } from './courses.service';

// ..
describe('CoursesService', () => {
  let service: CoursesService;
  let courseRepo: jest.Mocked<any>;
  let pricingRepo: jest.Mocked<any>;

  beforeEach(async () => {
    courseRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest
        .fn()
        .mockImplementation((d) => Promise.resolve({ id: 'c1', ...d })),
    };
    pricingRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest
        .fn()
        .mockImplementation((d) => Promise.resolve({ id: 'p1', ...d })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: getRepositoryToken(Course), useValue: courseRepo },
        { provide: getRepositoryToken(GradePricing), useValue: pricingRepo },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findById should throw if course not found', async () => {
    courseRepo.findOne.mockResolvedValue(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  it('createGradePricing should throw if duplicate', async () => {
    pricingRepo.findOne.mockResolvedValue({ id: 'existing' });
    await expect(
      service.createGradePricing({
        courseId: 'c1',
        grade: 'A',
        price: 100,
        graceDays: 5,
        centerSharePercent: 30,
      } as CreateGradePricingData),
    ).rejects.toThrow(ConflictException);
  });
});
