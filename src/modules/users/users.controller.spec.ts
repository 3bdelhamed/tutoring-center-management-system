import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: jest.Mocked<any>;

  beforeEach(async () => {
    usersService = {
      create: jest.fn(),
      listStudents: jest.fn().mockResolvedValue([]),
      listTeachers: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      activateStudent: jest.fn(),
      banUser: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
