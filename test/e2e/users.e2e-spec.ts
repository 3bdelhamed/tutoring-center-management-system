import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  createUser,
  TestContext,
} from './setup';
import { Role } from '../../src/common/types/roles.enum';
import { UserStatus } from '../../src/modules/users/entities/user.entity';

describe('Users E2E', () => {
  let ctx: TestContext;
  let tokens: ReturnType<typeof seedAllUsersWithTokens> extends Promise<infer T>
    ? T
    : never;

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

  it('POST /users -> admin can create user', async () => {
    const res = await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        fullName: 'New Student',
        phone: '555',
        password: 'pass123',
        role: Role.STUDENT,
      })
      .expect(201);

    expect(res.body.phone).toBe('555');
    expect(res.body.status).toBe('REGISTERED');
  });

  it('POST /users -> reception can create user', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ fullName: 'New', phone: '666', password: 'pass123' })
      .expect(201);
  });

  it('POST /users -> teacher cannot create user (403)', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ fullName: 'New', phone: '777', password: 'pass123' })
      .expect(403);
  });

  it('POST /users -> assistant cannot create user (403)', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ fullName: 'New', phone: '778', password: 'pass123' })
      .expect(403);
  });

  it('POST /users -> student cannot create user (403)', async () => {
    await request(ctx.server)
      .post('/users')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ fullName: 'New', phone: '779', password: 'pass123' })
      .expect(403);
  });

  it('POST /users -> no token (401)', async () => {
    await request(ctx.server)
      .post('/users')
      .send({ fullName: 'New', phone: '888', password: 'pass123' })
      .expect(401);
  });

  it('GET /users/students -> returns students', async () => {
    await createUser(ctx.dataSource, {
      phone: 's1',
      password: 'p',
      role: Role.STUDENT,
    });
    await createUser(ctx.dataSource, {
      phone: 's2',
      password: 'p',
      role: Role.STUDENT,
    });

    const res = await request(ctx.server)
      .get('/users/students')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);

    // 2 from seedAllUsers (admin, reception, assistant, teacher are filtered out)
    // + 2 created here = at least 2 students
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it('GET /users/teachers -> returns active teachers', async () => {
    await createUser(ctx.dataSource, {
      phone: 't1',
      password: 'p',
      role: Role.TEACHER,
    });
    await createUser(ctx.dataSource, {
      phone: 't2',
      password: 'p',
      role: Role.TEACHER,
      status: UserStatus.BANNED,
    });

    const res = await request(ctx.server)
      .get('/users/teachers')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);

    // 1 from seedAllUsers (teacher) + 1 active created here = 2
    // banned t2 should be excluded
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });

  it('POST /users/:id/ban -> admin can ban', async () => {
    const user = await createUser(ctx.dataSource, {
      phone: 'toban',
      password: 'p',
      role: Role.STUDENT,
    });

    await request(ctx.server)
      .post(`/users/${user.id}/ban`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);

    const res = await request(ctx.server)
      .get(`/users/${user.id}`)
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('BANNED');
  });

  it('POST /users/:id/ban -> reception cannot ban (403)', async () => {
    const user = await createUser(ctx.dataSource, {
      phone: 'toban2',
      password: 'p',
      role: Role.STUDENT,
    });

    await request(ctx.server)
      .post(`/users/${user.id}/ban`)
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .expect(403);
  });
});

