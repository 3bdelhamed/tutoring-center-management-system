import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course } from './entities/course.entity';
import { GradePricing } from './entities/grade-pricing.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateGradePricingDto } from './dto/create-grade-pricing.dto';
import { User, UserStatus } from '../users/entities/user.entity';
import { Role } from '../../common/types/roles.enum';

export interface CreateGradePricingData extends CreateGradePricingDto {
  courseId: string;
}

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private courseRepository: Repository<Course>,
    @InjectRepository(GradePricing)
    private gradePricingRepository: Repository<GradePricing>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async createCourse(dto: CreateCourseDto): Promise<Course> {
    // Validate teacher exists and is actually a TEACHER
    const teacher = await this.userRepository.findOne({
      where: { id: dto.teacherId },
    });

    if (!teacher) {
      throw new BadRequestException('Teacher not found');
    }
    if (teacher.role !== Role.TEACHER) {
      throw new BadRequestException('Selected user is not a teacher');
    }
    if (teacher.status === UserStatus.BANNED) {
      throw new BadRequestException('Teacher is banned');
    }

    const course = this.courseRepository.create({
      subject: dto.subject,
      teacherId: dto.teacherId,
    });
    return this.courseRepository.save(course);
  }

  async findById(id: string): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: ['teacher'],
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  async listActive(): Promise<Course[]> {
    return this.courseRepository.find({
      where: { isActive: true },
      relations: ['teacher'],
      order: { createdAt: 'DESC' },
    });
  }

  async listByTeacher(teacherId: string): Promise<Course[]> {
    return this.courseRepository.find({
      where: { teacherId, isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  async deactivateCourse(id: string): Promise<Course> {
    const course = await this.findById(id);
    course.isActive = false;
    return this.courseRepository.save(course);
  }

  async createGradePricing(dto: CreateGradePricingData): Promise<GradePricing> {
    const existing = await this.gradePricingRepository.findOne({
      where: { courseId: dto.courseId, grade: dto.grade },
    });

    if (existing) {
      throw new ConflictException(
        'Pricing already exists for this course and grade',
      );
    }

    const pricing = this.gradePricingRepository.create({
      courseId: dto.courseId,
      grade: dto.grade,
      price: dto.price,
      graceDays: dto.graceDays,
      centerSharePercent: dto.centerSharePercent,
    });

    return this.gradePricingRepository.save(pricing);
  }

  async findGradePricingById(id: string): Promise<GradePricing> {
    const pricing = await this.gradePricingRepository.findOne({
      where: { id },
      relations: ['course'],
    });
    if (!pricing) {
      throw new NotFoundException('Grade pricing not found');
    }
    return pricing;
  }

  async listPricingsByCourse(courseId: string): Promise<GradePricing[]> {
    return this.gradePricingRepository.find({
      where: { courseId },
      order: { grade: 'ASC' },
    });
  }
}
