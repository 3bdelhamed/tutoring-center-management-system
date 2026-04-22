import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, Repository } from 'typeorm';
import { FinancialOrchestrator } from '../../src/modules/financial/orchestrators/financial.orchestrator';
import { FinancialModule } from '../../src/modules/financial/financial.module';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Withdrawal } from '../../src/modules/financial/entities/withdrawal.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';
import {
  InsufficientBalanceError,
  InvalidAmountError,
} from '../../src/common/exceptions/business.exceptions';

describe('FinancialOrchestrator Integration', () => {
  let module: TestingModule;
  let orchestrator: FinancialOrchestrator;
  let dataSource: DataSource;
  let userRepo: Repository<User>;
  let tfRepo: Repository<TeacherFinancial>;
  let safeRepo: Repository<Safe>;
  let withdrawalRepo: Repository<Withdrawal>;

  const ADMIN_ID = '11111111-1111-1111-1111-111111111111';

  beforeAll(async () => {
    module = await buildTestModule({ imports: [FinancialModule] });
    orchestrator = module.get(FinancialOrchestrator);
    dataSource = module.get(DataSource);
    userRepo = dataSource.getRepository(User);
    tfRepo = dataSource.getRepository(TeacherFinancial);
    safeRepo = dataSource.getRepository(Safe);
    withdrawalRepo = dataSource.getRepository(Withdrawal);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    await truncateTables(dataSource);
  });

  async function seedTeacherWithBalance(balance: number) {
    const teacher = await userRepo.save({
      fullName: 'Teacher',
      phone: '111',
      password: 'x',
      role: Role.TEACHER,
      status: UserStatus.ACTIVE,
    });
    await tfRepo.save({
      teacherId: teacher.id,
      totalEarned: balance,
      totalWithdrawn: 0,
    });
    await safeRepo.save({ totalCollected: balance * 2, totalWithdrawn: 0 });
    return teacher;
  }

  it('should process withdrawal and update balances', async () => {
    const teacher = await seedTeacherWithBalance(5000);
    const result = await orchestrator.processWithdrawal(
      teacher.id,
      3000,
      ADMIN_ID,
      'Payout',
    );

    expect(result.amount).toBe(3000);
    expect(result.teacherBalanceAfter).toBe(2000);
    expect(result.safeBalanceAfter).toBe(7000);

    const tf = await tfRepo.findOne({ where: { teacherId: teacher.id } });
    expect(Number(tf.totalWithdrawn)).toBe(3000);

    const safe = await safeRepo.findOne({ where: {} });
    expect(Number(safe.totalWithdrawn)).toBe(3000);

    const withdrawals = await withdrawalRepo.find({
      where: { teacherId: teacher.id },
    });
    expect(withdrawals).toHaveLength(1);
  });

  it('should reject withdrawal exceeding balance', async () => {
    const teacher = await seedTeacherWithBalance(1000);
    await expect(
      orchestrator.processWithdrawal(teacher.id, 1500, ADMIN_ID),
    ).rejects.toThrow(InsufficientBalanceError);
  });

  it('should reject zero or negative withdrawal', async () => {
    const teacher = await seedTeacherWithBalance(1000);
    await expect(
      orchestrator.processWithdrawal(teacher.id, 0, ADMIN_ID),
    ).rejects.toThrow(InvalidAmountError);
    await expect(
      orchestrator.processWithdrawal(teacher.id, -100, ADMIN_ID),
    ).rejects.toThrow(InvalidAmountError);
  });
});
