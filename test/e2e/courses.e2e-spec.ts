import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  TestContext,
} from './setup';

describe('Courses E2E', () => {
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

  it('POST /courses -> admin can create', async () => {
    const res = await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ subject: 'Math', teacherId: tokens.teacher.id })
      .expect(201);

    expect(res.body.subject).toBe('Math');
  });

  it('POST /courses -> reception cannot create (403)', async () => {
    await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ subject: 'Math', teacherId: tokens.teacher.id })
      .expect(403);
  });

  it('POST /courses -> teacher cannot create (403)', async () => {
    await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ subject: 'Math', teacherId: tokens.teacher.id })
      .expect(403);
  });

  it('GET /courses -> any authorized can list', async () => {
    // Create a course via admin first
    await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ subject: 'Physics', teacherId: tokens.teacher.id })
      .expect(201);

    const res = await request(ctx.server)
      .get('/courses')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .expect(200);

    expect(res.body).toHaveLength(1);
  });

  it('GET /courses -> student cannot list (403)', async () => {
    await request(ctx.server)
      .get('/courses')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .expect(403);
  });

  it('POST /courses/:id/pricing -> admin can add pricing', async () => {
    const courseRes = await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ subject: 'Bio', teacherId: tokens.teacher.id })
      .expect(201);

    const res = await request(ctx.server)
      .post(`/courses/${courseRes.body.id}/pricing`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ grade: 'A', price: 500, graceDays: 5, centerSharePercent: 30 })
      .expect(201);

    expect(res.body.grade).toBe('A');
  });

  it('POST /courses/:id/pricing -> duplicate grade throws 409', async () => {
    const courseRes = await request(ctx.server)
      .post('/courses')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ subject: 'Bio2', teacherId: tokens.teacher.id })
      .expect(201);

    await request(ctx.server)
      .post(`/courses/${courseRes.body.id}/pricing`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ grade: 'A', price: 400, graceDays: 3, centerSharePercent: 20 })
      .expect(201);

    await request(ctx.server)
      .post(`/courses/${courseRes.body.id}/pricing`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ grade: 'A', price: 500, graceDays: 5, centerSharePercent: 30 })
      .expect(409);
  });
});

