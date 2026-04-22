import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User, UserStatus } from '../users/entities/user.entity';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: jest.Mocked<any>;
  let jwtService: jest.Mocked<any>;

  const mockUser = {
    id: 'u1',
    fullName: 'Test User',
    phone: '1234567890',
    role: 'ADMIN',
    status: UserStatus.ACTIVE,
    password: 'hashed_password',
  };

  beforeEach(async () => {
    userRepo = { findOne: jest.fn() };
    jwtService = { signAsync: jest.fn().mockResolvedValue('jwt-token') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return token and user on valid credentials', async () => {
      userRepo.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login('1234567890', 'password123');

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { phone: '1234567890' },
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(
        'password123',
        'hashed_password',
      );
      expect(result.accessToken).toBe('jwt-token');
      expect(result.user).toEqual({
        id: 'u1',
        fullName: 'Test User',
        phone: '1234567890',
        role: 'ADMIN',
        status: UserStatus.ACTIVE,
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        userId: 'u1',
        role: 'ADMIN',
        phone: '1234567890',
      });
    });

    it('should throw UnauthorizedException if user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.login('123', 'pass')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login('123', 'pass')).rejects.toThrow(
        'Invalid credentials',
      );
    });

    it('should throw UnauthorizedException if password does not match', async () => {
      userRepo.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login('1234567890', 'wrongpass')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login('1234567890', 'wrongpass')).rejects.toThrow(
        'Invalid credentials',
      );
    });

    it('should throw UnauthorizedException if user is banned', async () => {
      userRepo.findOne.mockResolvedValue({
        ...mockUser,
        status: UserStatus.BANNED,
      });
      await expect(service.login('1234567890', 'pass')).rejects.toThrow(
        'User is banned',
      );
    });

    it('should throw UnauthorizedException if password is not set', async () => {
      userRepo.findOne.mockResolvedValue({ ...mockUser, password: null });
      await expect(service.login('1234567890', 'pass')).rejects.toThrow(
        'Password not set',
      );
    });
  });

  describe('validateUser', () => {
    it('should return user if active', async () => {
      userRepo.findOne.mockResolvedValue(mockUser);
      const result = await service.validateUser('u1');
      expect(result.id).toBe('u1');
    });

    it('should throw if user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.validateUser('u1')).rejects.toThrow(
        'User not found',
      );
    });

    it('should throw if user banned', async () => {
      userRepo.findOne.mockResolvedValue({
        ...mockUser,
        status: UserStatus.BANNED,
      });
      await expect(service.validateUser('u1')).rejects.toThrow(
        'User is banned',
      );
    });
  });
});
