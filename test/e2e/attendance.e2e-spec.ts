import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedCourseEnrollment,
  TestContext,
} from './setup';

describe('Attendance E2E', () => {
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

  it('POST /attendance/scan -> admin can scan', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    const res = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    expect(res.body.allowed).toBe(true);
  });

  it('POST /attendance/scan -> reception can scan', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    const res = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    expect(res.body.allowed).toBe(true);
  });

  it('POST /attendance/scan -> assistant can scan', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    const res = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    expect(res.body.allowed).toBe(true);
  });

  it('POST /attendance/scan -> teacher cannot scan (403)', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(403);
  });

  it('POST /attendance/scan -> student cannot scan (403)', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(403);
  });

  it('POST /attendance/scan -> duplicate same day throws 409', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    const res = await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(409);

    expect(res.body.message).toContain('already recorded');
  });

  it('GET /attendance/enrollment/:id -> teacher can view', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    const res = await request(ctx.server)
      .get(`/attendance/enrollment/${enrollment.id}`)
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .expect(200);

    expect(res.body.records).toHaveLength(1);
  });
});
