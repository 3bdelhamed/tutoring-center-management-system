import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, Repository } from 'typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { EnrollmentService } from '../../src/modules/enrollment/enrollment.service';
import { EnrollmentModule } from '../../src/modules/enrollment/enrollment.module';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import {
  Enrollment,
  EnrollmentStatus,
} from '../../src/modules/enrollment/entities/enrollment.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';

describe('EnrollmentService Integration', () => {
  let module: TestingModule;
  let service: EnrollmentService;
  let dataSource: DataSource;
  let userRepo: Repository<User>;
  let courseRepo: Repository<Course>;
  let pricingRepo: Repository<GradePricing>;

  beforeAll(async () => {
    module = await buildTestModule({ imports: [EnrollmentModule] });
    service = module.get(EnrollmentService);
    dataSource = module.get(DataSource);
    userRepo = dataSource.getRepository(User);
    courseRepo = dataSource.getRepository(Course);
    pricingRepo = dataSource.getRepository(GradePricing);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    await truncateTables(dataSource);
  });

  async function seedData() {
    const student = await userRepo.save({
      fullName: 'Student',
      phone: '123',
      password: 'x',
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
    });
    const teacher = await userRepo.save({
      fullName: 'Teacher',
      phone: '456',
      password: 'x',
      role: Role.TEACHER,
      status: UserStatus.ACTIVE,
    });
    const course = await courseRepo.save({
      subject: 'Math',
      teacherId: teacher.id,
    });
    const pricing = await pricingRepo.save({
      courseId: course.id,
      grade: 'A',
      price: 500,
      graceDays: 5,
      centerSharePercent: 30,
    });
    return { student, teacher, course, pricing };
  }

  it('should create enrollment for active student', async () => {
    const { student, course, pricing } = await seedData();
    const result = await service.create({
      studentId: student.id,
      courseId: course.id,
      gradePricingId: pricing.id,
    });
    expect(result.studentId).toBe(student.id);
    expect(result.status).toBe(EnrollmentStatus.ACTIVE);
  });

  it('should throw if student banned', async () => {
    const { student, course, pricing } = await seedData();
    await userRepo.update(student.id, { status: UserStatus.BANNED });
    await expect(
      service.create({
        studentId: student.id,
        courseId: course.id,
        gradePricingId: pricing.id,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw if duplicate active enrollment', async () => {
    const { student, course, pricing } = await seedData();
    await service.create({
      studentId: student.id,
      courseId: course.id,
      gradePricingId: pricing.id,
    });
    await expect(
      service.create({
        studentId: student.id,
        courseId: course.id,
        gradePricingId: pricing.id,
      }),
    ).rejects.toThrow('already has an active enrollment');
  });

  it('should cancel enrollment', async () => {
    const { student, course, pricing } = await seedData();
    const enrollment = await service.create({
      studentId: student.id,
      courseId: course.id,
      gradePricingId: pricing.id,
    });
    const cancelled = await service.cancelEnrollment(enrollment.id);
    expect(cancelled.status).toBe(EnrollmentStatus.CANCELLED);
  });
});
