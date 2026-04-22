import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<any>;

  beforeEach(async () => {
    authService = {
      login: jest.fn().mockResolvedValue({
        accessToken: 'jwt-token',
        user: { id: 'u1', fullName: 'Admin', phone: '000', role: 'ADMIN' },
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should call authService.login with phone and password', async () => {
    const dto = { phone: '1234567890', password: 'secret123' };
    await controller.login(dto as any);

    expect(authService.login).toHaveBeenCalledWith('1234567890', 'secret123');
  });

  it('should return access token and user from service', async () => {
    const dto = { phone: '1234567890', password: 'secret123' };
    const result = await controller.login(dto as any);

    expect(result.accessToken).toBe('jwt-token');
    expect(result.user.role).toBe('ADMIN');
  });
});
