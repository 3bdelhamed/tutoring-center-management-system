import request from 'supertest';
import {
  buildE2EApp,
  truncateAll,
  seedAllUsersWithTokens,
  seedFinancialRecords,
  createUser,
  TestContext,
} from './setup';
import { Role } from '../../src/common/types/roles.enum';

describe('Financial E2E', () => {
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

  it('POST /financial/withdrawals -> admin can process', async () => {
    // FIX: seedFinancialRecords(teacherId, earned=5000, safeCollected=10000)
    // Initial safe balance = 10000 - 0 = 10000
    // After withdrawal of 3000: safe = 10000 - 3000 = 7000
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    const res = await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({
        teacherId: tokens.teacher.id,
        amount: 3000,
        note: 'Payout',
      })
      .expect(201);

    expect(res.body.amount).toBe(3000);
    expect(res.body.teacherBalanceAfter).toBe(2000); // 5000 - 3000
    // FIX: Was 37000 (wrong math), should be 7000 (10000 - 3000)
    expect(res.body.safeBalanceAfter).toBe(7000);
  });

  it('POST /financial/withdrawals -> reception cannot (403)', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .send({ teacherId: tokens.teacher.id, amount: 2000 })
      .expect(403);
  });

  it('POST /financial/withdrawals -> teacher cannot (403)', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .send({ teacherId: tokens.teacher.id, amount: 2000 })
      .expect(403);
  });

  it('POST /financial/withdrawals -> assistant cannot (403)', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .send({ teacherId: tokens.teacher.id, amount: 2000 })
      .expect(403);
  });

  it('POST /financial/withdrawals -> student cannot (403)', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .send({ teacherId: tokens.teacher.id, amount: 2000 })
      .expect(403);
  });

  it('GET /financial/teacher/:id -> teacher can view own balance', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    const res = await request(ctx.server)
      .get(`/financial/teacher/${tokens.teacher.id}`)
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .expect(200);

    expect(res.body.teacherBalance).toBe(5000);
  });

  it('GET /financial/safe -> admin only', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 5000, 10000);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .expect(200);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.receptionToken}`)
      .expect(403);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.teacherToken}`)
      .expect(403);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.assistantToken}`)
      .expect(403);

    await request(ctx.server)
      .get('/financial/safe')
      .set('Authorization', `Bearer ${tokens.studentToken}`)
      .expect(403);
  });

  it('POST /financial/withdrawals -> insufficient balance throws 422', async () => {
    await seedFinancialRecords(ctx.dataSource, tokens.teacher.id, 1000, 10000);

    await request(ctx.server)
      .post('/financial/withdrawals')
      .set('Authorization', `Bearer ${tokens.adminToken}`)
      .send({ teacherId: tokens.teacher.id, amount: 5000 })
      .expect(422);
  });
});
