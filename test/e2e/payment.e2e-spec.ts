import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedCourseEnrollment,
  TestContext,
} from './setup';

describe('Payment E2E', () => {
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

  it('POST /payments -> admin can record', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    const res = await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 500 }] })
      .expect(201);

    expect(res.body.receipts).toHaveLength(1);
    expect(res.body.receipts[0].amountPaid).toBe(500);
  });

  it('POST /payments -> reception can record', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    const res = await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 500 }] })
      .expect(201);

    expect(res.body.receipts).toHaveLength(1);
  });

  it('POST /payments -> teacher cannot record (403)', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 500 }] })
      .expect(403);
  });

  it('POST /payments -> assistant cannot record (403)', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 500 }] })
      .expect(403);
  });

  it('POST /payments -> student cannot record (403)', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 500 }] })
      .expect(403);
  });

  it('GET /payments/enrollment/:id -> admin/reception can list', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ payments: [{ enrollmentId: enrollment.id, amount: 300 }] })
      .expect(201);

    const res = await request(ctx.server)
      .get(`/payments/enrollment/${enrollment.id}`)
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .expect(200);

    expect(res.body.payments).toHaveLength(1);
  });
});

