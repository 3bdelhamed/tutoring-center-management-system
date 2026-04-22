import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedCourseEnrollment,
  seedCourseAndPricing, // ← ADD this import
  TestContext,
} from './setup';

describe('Enrollment E2E', () => {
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

  it('POST /enrollments -> admin can enroll', async () => {
    // ✅ Use seedCourseAndPricing — no pre-existing enrollment
    const { pricing } = await seedCourseAndPricing(
      ctx.dataSource,
      tokens.teacher.id,
    );

    const res = await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        studentId: tokens.student.id,
        courseId: pricing.courseId,
        gradePricingId: pricing.id,
      })
      .expect(201);

    expect(res.body.studentId).toBe(tokens.student.id);
  });

  it('POST /enrollments -> reception can enroll', async () => {
    // ✅ Use seedCourseAndPricing — no pre-existing enrollment
    const { pricing } = await seedCourseAndPricing(
      ctx.dataSource,
      tokens.teacher.id,
    );

    const res = await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({
        studentId: tokens.student.id,
        courseId: pricing.courseId,
        gradePricingId: pricing.id,
      })
      .expect(201);

    expect(res.body.studentId).toBe(tokens.student.id);
  });

  it('POST /enrollments -> teacher cannot enroll (403)', async () => {
    const { pricing } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({
        studentId: tokens.student.id,
        courseId: pricing.courseId,
        gradePricingId: pricing.id,
      })
      .expect(403);
  });

  it('POST /enrollments -> student cannot enroll (403)', async () => {
    const { pricing } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({
        studentId: tokens.student.id,
        courseId: pricing.courseId,
        gradePricingId: pricing.id,
      })
      .expect(403);
  });

  it('GET /enrollments/:id -> teacher can view', async () => {
    const { enrollment, pricing } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .get(`/enrollments/${enrollment.id}`)
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .expect(200);
  });

  it('DELETE /enrollments/:id -> admin can cancel', async () => {
    // ✅ Use seedCourseAndPricing — then create enrollment via API
    const { pricing } = await seedCourseAndPricing(
      ctx.dataSource,
      tokens.teacher.id,
    );

    const createRes = await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        studentId: tokens.student.id,
        courseId: pricing.courseId,
        gradePricingId: pricing.id,
      })
      .expect(201);

    await request(ctx.server)
      .delete(`/enrollments/${createRes.body.id}`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);
  });
});
