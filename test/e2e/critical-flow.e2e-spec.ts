import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedCourseEnrollment,
  seedFinancialRecords,
  TestContext,
} from './setup';
import {
  Subscription,
  SubscriptionStatus,
} from '../../src/modules/subscription/entities/subscription.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Attendance } from '../../src/modules/attendance/entities/attendance.entity';
import { Role } from '../../src/common/types/roles.enum';

describe('Critical Business Flow E2E', () => {
  let ctx: TestContext;
  let tokens: Awaited<ReturnType<typeof seedAllUsersWithTokens>>;

  beforeAll(async () => {
    ctx = await buildE2EApp();
  }, 30000);

  afterAll(async () => {
    if (ctx?.app) {
      await ctx.app.close();
    }
  });

  beforeEach(async () => {
    await truncateAll(ctx.dataSource);
    tokens = await seedAllUsersWithTokens(ctx.server, ctx.dataSource);
  });

  it('Full lifecycle: create student -> course -> enroll -> pay -> attend -> withdraw', async () => {
    // 1. Create a student via reception (uses the seeded users)
    const studentRes = await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({
        fullName: 'Ahmed',
        phone: '01000000000',
        password: 'student123',
        role: Role.STUDENT,
      })
      .expect(201);
    const studentId = studentRes.body.id;

    // 2. Create course via admin using seeded teacher
    const courseRes = await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ subject: 'Mathematics', teacherId: tokens.teacher.id })
      .expect(201);
    const courseId = courseRes.body.id;

    // 3. Add pricing
    const pricingRes = await request(ctx.server)
      .post(`/courses/${courseId}/pricing`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        grade: 'Grade 10',
        price: 1000,
        graceDays: 5,
        centerSharePercent: 20,
      })
      .expect(201);
    const pricingId = pricingRes.body.id;

    // 4. Enroll student
    const enrollRes = await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ studentId, courseId, gradePricingId: pricingId })
      .expect(201);
    const enrollmentId = enrollRes.body.id;

    // 5. Record payment
    const paymentRes = await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ payments: [{ enrollmentId, amount: 1000 }] })
      .expect(201);

    expect(paymentRes.body.receipts[0].amountPaid).toBe(1000);
    expect(paymentRes.body.receipts[0].teacherShare).toBe(800);
    expect(paymentRes.body.receipts[0].centerShare).toBe(200);
    expect(paymentRes.body.receipts[0].newSubscriptionStatus).toBe('ACTIVE');

    // Verify subscription is ACTIVE
    const subRepo = ctx.dataSource.getRepository(Subscription);
    const subscription = await subRepo.findOne({ where: { enrollmentId } });
    expect(subscription.status).toBe('ACTIVE');

    // Verify teacher earned
    const tfRepo = ctx.dataSource.getRepository(TeacherFinancial);
    const tf = await tfRepo.findOne({
      where: { teacherId: tokens.teacher.id },
    });
    expect(Number(tf.totalEarned)).toBe(800);

    // Verify safe
    const safeRepo = ctx.dataSource.getRepository(Safe);
    const safe = await safeRepo.findOne({ where: {} });
    expect(Number(safe.totalCollected)).toBe(1000);

    // 6. Student attends (assistant scans)
    const scanRes = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ enrollmentId })
      .expect(201);

    expect(scanRes.body.allowed).toBe(true);
    expect(scanRes.body.status).toBe('ACTIVE');

    const attRepo = ctx.dataSource.getRepository(Attendance);
    const attendances = await attRepo.find({ where: { enrollmentId } });
    expect(attendances).toHaveLength(1);

    // 7. Teacher withdraws
    const withdrawRes = await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        teacherId: tokens.teacher.id,
        amount: 500,
        note: 'Weekly payout',
      })
      .expect(201);

    expect(withdrawRes.body.amount).toBe(500);
    expect(withdrawRes.body.teacherBalanceAfter).toBe(300); // 800 - 500

    const tfAfter = await tfRepo.findOne({
      where: { teacherId: tokens.teacher.id },
    });
    expect(Number(tfAfter.totalWithdrawn)).toBe(500);

    const safeAfter = await safeRepo.findOne({ where: {} });
    expect(Number(safeAfter.totalWithdrawn)).toBe(500);
    expect(
      Number(safeAfter.totalCollected) - Number(safeAfter.totalWithdrawn),
    ).toBe(500);
  });

  it('Blocked student cannot attend without override', async () => {
    // Create expired subscription scenario
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
      { graceDays: 0 },
    );

    // Manually set subscription to expired state
    const subRepo = ctx.dataSource.getRepository(Subscription);
    await subRepo.update(
      { enrollmentId: enrollment.id },
      { graceDeadline: '2020-01-01', status: SubscriptionStatus.BLOCKED },
    );

    // Try to scan -> should be blocked
    const scanRes = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(403);

    expect(scanRes.body.reason).toBeDefined();
  });
});
