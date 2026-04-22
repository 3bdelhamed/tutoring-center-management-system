import request from 'supertest';
// ✅ ADD createUser to the existing imports at the top
import {
  buildE2EApp,
  truncateAll,
  seedAllUsers,
  createUser,
  TestContext,
} from './setup';

// ... inside your test, REMOVE this line:
// const { createUser } = await import('./setup');
import { Role } from '../../src/common/types/roles.enum';
import { UserStatus } from '../../src/modules/users/entities/user.entity';

describe('Auth E2E', () => {
  let ctx: TestContext;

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
  });

  it('POST /auth/login -> success with valid credentials', async () => {
    const { admin } = await seedAllUsers(ctx.dataSource);

    const res = await request(ctx.server)
      .post('/auth/login')
      .send({ phone: admin.phone, password: 'pass' })
      .expect(200);

    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.role).toBe('ADMIN');
  });

  it('POST /auth/login -> 401 with wrong password', async () => {
    const { admin } = await seedAllUsers(ctx.dataSource);

    await request(ctx.server)
      .post('/auth/login')
      .send({ phone: admin.phone, password: 'wrong' })
      .expect(401);
  });

  it('POST /auth/login -> 401 with non-existent user', async () => {
    await request(ctx.server)
      .post('/auth/login')
      .send({ phone: '999', password: 'any' })
      .expect(401);
  });

  it('POST /auth/login -> 401 for banned user', async () => {
    await createUser(ctx.dataSource, {
      phone: 'banned-user',
      password: 'secret123',
      role: Role.STUDENT,
      status: UserStatus.BANNED,
    });

    const res = await request(ctx.server)
      .post('/auth/login')
      .send({ phone: 'banned-user', password: 'secret123' })
      .expect(401);

    expect(res.body.message).toContain('banned');
  });

  it('POST /auth/login -> 400 with missing fields', async () => {
    await request(ctx.server)
      .post('/auth/login')
      .send({ phone: '123' })
      .expect(400);
  });

  it('POST /auth/login -> each role can login', async () => {
    const { admin, reception, assistant, teacher, student } =
      await seedAllUsers(ctx.dataSource);

    for (const user of [admin, reception, assistant, teacher, student]) {
      const res = await request(ctx.server)
        .post('/auth/login')
        .send({ phone: user.phone, password: 'pass' })
        .expect(200);

      expect(res.body.accessToken).toBeDefined();
      expect(res.body.user.role).toBe(user.role);
    }
  });
});
