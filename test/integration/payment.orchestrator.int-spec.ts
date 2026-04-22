import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, Repository } from 'typeorm';
import { PaymentOrchestrator } from '../../src/modules/payment/orchestrators/payment.orchestrator';
import { PaymentModule } from '../../src/modules/payment/payment.module';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import { Enrollment } from '../../src/modules/enrollment/entities/enrollment.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../src/modules/subscription/entities/subscription.entity';
import { Payment } from '../../src/modules/payment/entities/payment.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';

describe('PaymentOrchestrator Integration', () => {
  let module: TestingModule;
  let orchestrator: PaymentOrchestrator;
  let dataSource: DataSource;
  let userRepo: Repository<User>;
  let courseRepo: Repository<Course>;
  let pricingRepo: Repository<GradePricing>;
  let enrollmentRepo: Repository<Enrollment>;
  let subscriptionRepo: Repository<Subscription>;
  let paymentRepo: Repository<Payment>;
  let tfRepo: Repository<TeacherFinancial>;
  let safeRepo: Repository<Safe>;

  const ADMIN_ID = '11111111-1111-1111-1111-111111111111';

  beforeAll(async () => {
    module = await buildTestModule({ imports: [PaymentModule] });
    orchestrator = module.get(PaymentOrchestrator);
    dataSource = module.get(DataSource);
    userRepo = dataSource.getRepository(User);
    courseRepo = dataSource.getRepository(Course);
    pricingRepo = dataSource.getRepository(GradePricing);
    enrollmentRepo = dataSource.getRepository(Enrollment);
    subscriptionRepo = dataSource.getRepository(Subscription);
    paymentRepo = dataSource.getRepository(Payment);
    tfRepo = dataSource.getRepository(TeacherFinancial);
    safeRepo = dataSource.getRepository(Safe);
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

  it('should process full payment and update all financial records', async () => {
    const { teacher, enrollment } = await seedScenario();
    const result = await orchestrator.processPayments(
      [{ enrollmentId: enrollment.id, amount: 500 }],
      ADMIN_ID,
    );

    expect(result.receipts).toHaveLength(1);
    expect(result.receipts[0].amountPaid).toBe(500);
    expect(result.receipts[0].teacherShare).toBe(350);
    expect(result.receipts[0].centerShare).toBe(150);
    expect(result.receipts[0].newSubscriptionStatus).toBe(
      SubscriptionStatus.ACTIVE,
    );

    const subscription = await subscriptionRepo.findOne({
      where: { enrollmentId: enrollment.id },
    });
    expect(Number(subscription.paidAmount)).toBe(500);
    expect(subscription.status).toBe(SubscriptionStatus.ACTIVE);

    const payments = await paymentRepo.find({
      where: { enrollmentId: enrollment.id },
    });
    expect(payments).toHaveLength(1);

    const tf = await tfRepo.findOne({ where: { teacherId: teacher.id } });
    expect(Number(tf.totalEarned)).toBe(350);

    const safe = await safeRepo.findOne({ where: {} });
    expect(Number(safe.totalCollected)).toBe(500);
  });

  it('should cap overpayment and discard excess', async () => {
    const { enrollment } = await seedScenario();
    await orchestrator.processPayments(
      [{ enrollmentId: enrollment.id, amount: 500 }],
      ADMIN_ID,
    );

    const second = await orchestrator.processPayments(
      [{ enrollmentId: enrollment.id, amount: 100 }],
      ADMIN_ID,
    );
    expect(second.receipts[0].amountPaid).toBe(0);
    expect(second.receipts[0].message).toContain('already fully paid');
  });

  it('should create subscription if none exists', async () => {
    const { enrollment } = await seedScenario();
    const before = await subscriptionRepo.count({
      where: { enrollmentId: enrollment.id },
    });
    expect(before).toBe(0);

    await orchestrator.processPayments(
      [{ enrollmentId: enrollment.id, amount: 100 }],
      ADMIN_ID,
    );

    const after = await subscriptionRepo.count({
      where: { enrollmentId: enrollment.id },
    });
    expect(after).toBe(1);
  });
});
