import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User, UserStatus } from './entities/user.entity';
import { Role } from '../../common/types/roles.enum';

jest.mock('bcrypt');

describe('UsersService', () => {
  let service: UsersService;
  let repo: jest.Mocked<any>;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn().mockImplementation((d) => d),
      save: jest
        .fn()
        .mockImplementation((d) => Promise.resolve({ id: 'u1', ...d })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('create should hash password and default role to STUDENT', async () => {
    repo.findOne.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_pass');

    const result = await service.create({
      fullName: 'A',
      phone: '123',
      password: 'secret123',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('secret123', 10);
    expect(result.password).toBe('hashed_pass');
    expect(result.role).toBe(Role.STUDENT);
    expect(result.status).toBe(UserStatus.REGISTERED);
  });

  it('create should set ACTIVE status for non-student roles', async () => {
    repo.findOne.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

    const result = await service.create({
      fullName: 'Admin',
      phone: '999',
      password: 'admin12',
      role: Role.ADMIN,
    });

    expect(result.status).toBe(UserStatus.ACTIVE);
    expect(result.role).toBe(Role.ADMIN);
  });
});
