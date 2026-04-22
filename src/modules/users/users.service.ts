import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserStatus } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { Role } from '../../common/types/roles.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const existing = await this.userRepository.findOne({
      where: { phone: dto.phone },
    });

    if (existing) {
      throw new ConflictException('Phone number already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const resolvedRole = dto.role || Role.STUDENT;

    const user = this.userRepository.create({
      fullName: dto.fullName,
      phone: dto.phone,
      password: hashedPassword,
      role: resolvedRole,
      status:
        resolvedRole === Role.STUDENT
          ? UserStatus.REGISTERED
          : UserStatus.ACTIVE,
    });

    return this.userRepository.save(user);
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findByPhone(phone: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { phone } });
  }

  async activateStudent(id: string): Promise<User> {
    const user = await this.findById(id);
    if (user.role !== Role.STUDENT) {
      throw new ConflictException('Only students can be activated');
    }
    user.status = UserStatus.ACTIVE;
    return this.userRepository.save(user);
  }

  async banUser(id: string): Promise<User> {
    const user = await this.findById(id);
    user.status = UserStatus.BANNED;
    return this.userRepository.save(user);
  }

  async unbanUser(id: string): Promise<User> {
    const user = await this.findById(id);
    if (user.status !== UserStatus.BANNED) {
      throw new ConflictException('User is not banned');
    }
    user.status = UserStatus.ACTIVE;
    return this.userRepository.save(user);
  }

  async listByRole(role: Role): Promise<User[]> {
    return this.userRepository.find({
      where: { role },
      order: { createdAt: 'DESC' },
    });
  }

  async listStudents(): Promise<User[]> {
    return this.userRepository.find({
      where: { role: Role.STUDENT },
      order: { createdAt: 'DESC' },
    });
  }

  async listTeachers(): Promise<User[]> {
    return this.userRepository.find({
      where: { role: Role.TEACHER, status: UserStatus.ACTIVE },
      order: { createdAt: 'DESC' },
    });
  }
}
