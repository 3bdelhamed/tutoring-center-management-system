import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../../src/modules/auth/auth.service';
import { AuthModule } from '../../src/modules/auth/auth.module';
import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Role } from '../../src/common/types/roles.enum';
import { buildTestModule, truncateTables } from './setup';

describe('AuthService Integration', () => {
  let module: TestingModule;
  let authService: AuthService;
  let dataSource: DataSource;
  let userRepo: Repository<User>;

  beforeAll(async () => {
    module = await buildTestModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule],
    });
    authService = module.get(AuthService);
    dataSource = module.get(DataSource);
    userRepo = dataSource.getRepository(User);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    await truncateTables(dataSource);
  });

  it('should login with valid credentials', async () => {
    const hashed = await bcrypt.hash('secret123', 10);
    await userRepo.save({
      fullName: 'Admin',
      phone: '000',
      password: hashed,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    });

    const result = await authService.login('000', 'secret123');
    expect(result.accessToken).toBeDefined();
    expect(result.user.phone).toBe('000');
  });

  it('should reject wrong password', async () => {
    const hashed = await bcrypt.hash('secret123', 10);
    await userRepo.save({
      fullName: 'User',
      phone: '111',
      password: hashed,
      role: Role.RECEPTION,
      status: UserStatus.ACTIVE,
    });

    await expect(authService.login('111', 'wrong')).rejects.toThrow(
      'Invalid credentials',
    );
  });

  it('should reject banned user', async () => {
    const hashed = await bcrypt.hash('secret123', 10);
    await userRepo.save({
      fullName: 'Banned',
      phone: '222',
      password: hashed,
      role: Role.STUDENT,
      status: UserStatus.BANNED,
    });

    await expect(authService.login('222', 'secret123')).rejects.toThrow(
      'User is banned',
    );
  });

  it('should reject user with no password set', async () => {
    await userRepo.save({
      fullName: 'NoPass',
      phone: '333',
      password: null as any,
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
    });

    await expect(authService.login('333', 'any')).rejects.toThrow(
      'Password not set',
    );
  });
});
