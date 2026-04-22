import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, Repository } from 'typeorm';
import { AttendanceModule } from '../../src/modules/attendance/attendance.module';
import { EntryOrchestrator } from '../../src/modules/attendance/orchestrators/entry.orchestrator';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import {
  Enrollment,
  EnrollmentStatus,
} from '../../src/modules/enrollment/entities/enrollment.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../src/modules/subscription/entities/subscription.entity';
import { Attendance } from '../../src/modules/attendance/entities/attendance.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';
import {
  DuplicateAttendanceError,
  AccessDeniedError,
} from '../../src/common/exceptions/business.exceptions';

describe('EntryOrchestrator Integration', () => {
  let module: TestingModule;
  let orchestrator: EntryOrchestrator;
  let dataSource: DataSource;
  let userRepo: Repository<User>;
  let courseRepo: Repository<Course>;
  let pricingRepo: Repository<GradePricing>;
  let enrollmentRepo: Repository<Enrollment>;
  let subscriptionRepo: Repository<Subscription>;
  let attendanceRepo: Repository<Attendance>;

  const SCANNER_ID = '22222222-2222-2222-2222-222222222222';

  beforeAll(async () => {
    module = await buildTestModule({ imports: [AttendanceModule] });
    orchestrator = module.get(EntryOrchestrator);
    dataSource = module.get(DataSource);
    userRepo = dataSource.getRepository(User);
    courseRepo = dataSource.getRepository(Course);
    pricingRepo = dataSource.getRepository(GradePricing);
    enrollmentRepo = dataSource.getRepository(Enrollment);
    subscriptionRepo = dataSource.getRepository(Subscription);
    attendanceRepo = dataSource.getRepository(Attendance);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    await truncateTables(dataSource);
  });

  async function seedScenario() {
    const teacher = await userRepo.save({
      fullName: 'Teacher',
      phone: '111',
      password: 'x',
      role: Role.TEACHER,
      status: UserStatus.ACTIVE,
    });
    const student = await userRepo.save({
      fullName: 'Student',
      phone: '222',
      password: 'x',
      role: Role.STUDENT,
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
    const enrollment = await enrollmentRepo.save({
      studentId: student.id,
      courseId: course.id,
      gradePricingId: pricing.id,
      enrolledAt: new Date(),
    });
    return { teacher, student, course, pricing, enrollment };
  }

  it('should allow entry and set status to GRACE on first scan within grace period', async () => {
    const { enrollment } = await seedScenario();
    const result = await orchestrator.processEntry(
      enrollment.id,
      SCANNER_ID,
      false,
      null,
    );

    expect(result.allowed).toBe(true);
    expect(result.overridden).toBe(false);
    expect(result.status).toBe(SubscriptionStatus.GRACE);

    const attendances = await attendanceRepo.find({
      where: { enrollmentId: enrollment.id },
    });
    expect(attendances).toHaveLength(1);

    const subscription = await subscriptionRepo.findOne({
      where: { enrollmentId: enrollment.id },
    });
    expect(subscription.status).toBe(SubscriptionStatus.GRACE);
  });

  it('should throw DuplicateAttendanceError on same-day re-scan', async () => {
    const { enrollment } = await seedScenario();
    await orchestrator.processEntry(enrollment.id, SCANNER_ID, false, null);
    await expect(
      orchestrator.processEntry(enrollment.id, SCANNER_ID, false, null),
    ).rejects.toThrow(DuplicateAttendanceError);
  });

  it('should block entry after grace deadline if unpaid', async () => {
    const { enrollment } = await seedScenario();
    await subscriptionRepo.save({
      enrollmentId: enrollment.id,
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      requiredAmount: 500,
      paidAmount: 0,
      graceDays: 5,
      graceDeadline: '2020-01-01',
      status: SubscriptionStatus.NOT_STARTED,
    });

    await expect(
      orchestrator.processEntry(enrollment.id, SCANNER_ID, false, null),
    ).rejects.toThrow(AccessDeniedError);
  });
});
