import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  ForbiddenException,
  HttpCode,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload.interface';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(Role.ADMIN, Role.RECEPTION)
  async create(@Body() dto: CreateUserDto, @CurrentUser() user: JwtPayload) {
    if (user.role === Role.RECEPTION && dto.role && dto.role !== Role.STUDENT) {
      throw new ForbiddenException('Reception can only register students');
    }
    return this.usersService.create(dto);
  }

  @Get('students')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async listStudents() {
    return this.usersService.listStudents();
  }

  @Get('teachers')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async listTeachers() {
    return this.usersService.listTeachers();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Post(':id/activate')
  @Roles(Role.ADMIN, Role.RECEPTION)
  @HttpCode(200)
  async activate(@Param('id') id: string) {
    return this.usersService.activateStudent(id);
  }

  @Post(':id/ban')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  async ban(@Param('id') id: string) {
    return this.usersService.banUser(id);
  }

  @Post(':id/unban')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  async unban(@Param('id') id: string) {
    return this.usersService.unbanUser(id);
  }
}
