import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, Repository } from 'typeorm';
import { UsersService } from '../../src/modules/users/users.service';
import { UsersModule } from '../../src/modules/users/users.module';
import { CoursesService } from '../../src/modules/courses/courses.service';
import { CoursesModule } from '../../src/modules/courses/courses.module';
import { EnrollmentService } from '../../src/modules/enrollment/enrollment.service';
import { EnrollmentModule } from '../../src/modules/enrollment/enrollment.module';
import { PaymentOrchestrator } from '../../src/modules/payment/orchestrators/payment.orchestrator';
import { PaymentModule } from '../../src/modules/payment/payment.module';
import { EntryOrchestrator } from '../../src/modules/attendance/orchestrators/entry.orchestrator';
import { AttendanceModule } from '../../src/modules/attendance/attendance.module';
import { FinancialOrchestrator } from '../../src/modules/financial/orchestrators/financial.orchestrator';
import { FinancialModule } from '../../src/modules/financial/financial.module';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import { Enrollment } from '../../src/modules/enrollment/entities/enrollment.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../src/modules/subscription/entities/subscription.entity';
import { Payment } from '../../src/modules/payment/entities/payment.entity';
import { Attendance } from '../../src/modules/attendance/entities/attendance.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Withdrawal } from '../../src/modules/financial/entities/withdrawal.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';

describe('Critical Business Flow Integration', () => {
  let module: TestingModule;
  let dataSource: DataSource;
  let usersService: UsersService;
  let coursesService: CoursesService;
  let enrollmentService: EnrollmentService;
  let paymentOrchestrator: PaymentOrchestrator;
  let entryOrchestrator: EntryOrchestrator;
  let financialOrchestrator: FinancialOrchestrator;

  let userRepo: Repository<User>;
  let courseRepo: Repository<Course>;
  let pricingRepo: Repository<GradePricing>;
  let enrollmentRepo: Repository<Enrollment>;
  let subscriptionRepo: Repository<Subscription>;
  let paymentRepo: Repository<Payment>;
  let attendanceRepo: Repository<Attendance>;
  let tfRepo: Repository<TeacherFinancial>;
  let safeRepo: Repository<Safe>;
  let withdrawalRepo: Repository<Withdrawal>;

  const ADMIN_ID = '11111111-1111-1111-1111-111111111111';
  const SCANNER_ID = '22222222-2222-2222-2222-222222222222';

  beforeAll(async () => {
    module = await buildTestModule({
      imports: [
        UsersModule,
        CoursesModule,
        EnrollmentModule,
        PaymentModule,
        AttendanceModule,
        FinancialModule,
      ],
    });

    dataSource = module.get(DataSource);
    usersService = module.get(UsersService);
    coursesService = module.get(CoursesService);
    enrollmentService = module.get(EnrollmentService);
    paymentOrchestrator = module.get(PaymentOrchestrator);
    entryOrchestrator = module.get(EntryOrchestrator);
    financialOrchestrator = module.get(FinancialOrchestrator);

    userRepo = dataSource.getRepository(User);
    courseRepo = dataSource.getRepository(Course);
    pricingRepo = dataSource.getRepository(GradePricing);
    enrollmentRepo = dataSource.getRepository(Enrollment);
    subscriptionRepo = dataSource.getRepository(Subscription);
    paymentRepo = dataSource.getRepository(Payment);
    attendanceRepo = dataSource.getRepository(Attendance);
    tfRepo = dataSource.getRepository(TeacherFinancial);
    safeRepo = dataSource.getRepository(Safe);
    withdrawalRepo = dataSource.getRepository(Withdrawal);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    await truncateTables(dataSource);
  });

  it('Full lifecycle: enrollment -> payment -> attendance -> withdrawal', async () => {
    // 1. Create users
    const admin = await usersService.create({
      fullName: 'Admin',
      phone: '000',
      password: 'admin123',
      role: Role.ADMIN,
    });
    const teacher = await usersService.create({
      fullName: 'Teacher',
      phone: '111',
      password: 'teacher123',
      role: Role.TEACHER,
    });
    const student = await usersService.create({
      fullName: 'Student',
      phone: '222',
      password: 'student123',
      role: Role.STUDENT,
    });

    // 2. Create course and pricing
    const course = await coursesService.createCourse({
      subject: 'Physics',
      teacherId: teacher.id,
    });
    const pricing = await coursesService.createGradePricing({
      courseId: course.id,
      grade: 'A',
      price: 1000,
      graceDays: 5,
      centerSharePercent: 20,
    });

    // 3. Enroll student
    const enrollment = await enrollmentService.create({
      studentId: student.id,
      courseId: course.id,
      gradePricingId: pricing.id,
    });
    expect(enrollment.status).toBe('ACTIVE');

    // 4. Record full payment
    const paymentResult = await paymentOrchestrator.processPayments(
      [{ enrollmentId: enrollment.id, amount: 1000 }],
      ADMIN_ID,
    );
    expect(paymentResult.receipts[0].newSubscriptionStatus).toBe(
      SubscriptionStatus.ACTIVE,
    );
    expect(paymentResult.receipts[0].teacherShare).toBe(800);
    expect(paymentResult.receipts[0].centerShare).toBe(200);

    const subscription = await subscriptionRepo.findOne({
      where: { enrollmentId: enrollment.id },
    });
    expect(subscription.status).toBe(SubscriptionStatus.ACTIVE);

    const tf = await tfRepo.findOne({ where: { teacherId: teacher.id } });
    expect(Number(tf.totalEarned)).toBe(800);

    const safe = await safeRepo.findOne({ where: {} });
    expect(Number(safe.totalCollected)).toBe(1000);

    // 5. Student attends class
    const entryResult = await entryOrchestrator.processEntry(
      enrollment.id,
      SCANNER_ID,
      false,
      null,
    );
    expect(entryResult.allowed).toBe(true);
    expect(entryResult.status).toBe(SubscriptionStatus.ACTIVE);

    const attendances = await attendanceRepo.find({
      where: { enrollmentId: enrollment.id },
    });
    expect(attendances).toHaveLength(1);

    // 6. Teacher withdraws earnings
    const withdrawalResult = await financialOrchestrator.processWithdrawal(
      teacher.id,
      500,
      ADMIN_ID,
      'Partial payout',
    );
    expect(withdrawalResult.amount).toBe(500);
    expect(withdrawalResult.teacherBalanceAfter).toBe(300);

    const tfAfter = await tfRepo.findOne({ where: { teacherId: teacher.id } });
    expect(Number(tfAfter.totalWithdrawn)).toBe(500);

    const safeAfter = await safeRepo.findOne({ where: {} });
    expect(Number(safeAfter.totalWithdrawn)).toBe(500);
    expect(
      Number(safeAfter.totalCollected) - Number(safeAfter.totalWithdrawn),
    ).toBe(500);

    const withdrawals = await withdrawalRepo.find({
      where: { teacherId: teacher.id },
    });
    expect(withdrawals).toHaveLength(1);
  });
});
