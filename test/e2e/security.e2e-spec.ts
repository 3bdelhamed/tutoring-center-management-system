import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedCourseEnrollment,
  TestContext,
} from './setup';

describe('Security E2E', () => {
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

  it('no token -> 401 on all protected routes', async () => {
    await request(ctx.server).get('/users/students').expect(401);
    await request(ctx.server).get('/courses').expect(401);
    await request(ctx.server).get('/enrollments/any-id').expect(401);
    await request(ctx.server).post('/payments').expect(401);
    await request(ctx.server).post('/attendance/scan').expect(401);
    await request(ctx.server).get('/financial/safe').expect(401);
  });

  it('STUDENT role -> 403 on all admin/reception/teacher/assistant endpoints', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ fullName: 'Hacker', phone: '999', password: 'p' })
      .expect(403);

    await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ subject: 'Hack', teacherId: 'any' })
      .expect(403);

    await request(ctx.server)
      .post('/enrollments')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ studentId: 'any', courseId: 'any', gradePricingId: 'any' })
      .expect(403);

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ payments: [] })
      .expect(403);

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ enrollmentId: 'any' })
      .expect(403);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ teacherId: 'any', amount: 100 })
      .expect(403);
  });

  it('RECEPTION cannot access admin-only endpoints', async () => {
    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ teacherId: 'any', amount: 100 })
      .expect(403);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .expect(403);

    await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ subject: 'X', teacherId: 'any' })
      .expect(403);
  });

  it('TEACHER cannot access admin/reception endpoints', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ fullName: 'Bad', phone: '999', password: 'p' })
      .expect(403);

    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ payments: [] })
      .expect(403);

    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ enrollmentId: 'any' })
      .expect(403);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ teacherId: 'any', amount: 100 })
      .expect(403);
  });

  it('ASSISTANT can only scan attendance', async () => {
    const { enrollment } = await seedCourseEnrollment(
      ctx.dataSource,
      tokens.teacher.id,
      tokens.student.id,
    );

    // Assistant CAN scan
    await request(ctx.server)
      .post('/attendance/scan')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ enrollmentId: enrollment.id })
      .expect(201);

    // Assistant CANNOT do other things
    await request(ctx.server)
      .post('/payments')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ payments: [] })
      .expect(403);

    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ fullName: 'X', phone: '999', password: 'p' })
      .expect(403);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ teacherId: 'any', amount: 100 })
      .expect(403);
  });

  it('invalid JWT -> 401', async () => {
    await request(ctx.server)
      .get('/users/students')
      .set('Authorization', 'Bearer invalid-token-here')
      .expect(401);
  });

  it('expired or malformed JWT -> 401', async () => {
    await request(ctx.server)
      .get('/users/students')
      .set(
        'Authorization',
        'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.wrong-signature',
      )
      .expect(401);
  });
});
