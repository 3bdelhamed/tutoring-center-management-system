import { Test, TestingModule } from '@nestjs/testing';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

describe('CoursesController', () => {
  let controller: CoursesController;
  let coursesService: jest.Mocked<any>;

  beforeEach(async () => {
    coursesService = {
      createCourse: jest.fn(),
      listActive: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      createGradePricing: jest.fn(),
      listPricingsByCourse: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CoursesController],
      providers: [{ provide: CoursesService, useValue: coursesService }],
    }).compile();

    controller = module.get<CoursesController>(CoursesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
