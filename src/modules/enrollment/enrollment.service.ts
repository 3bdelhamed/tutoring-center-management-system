import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enrollment, EnrollmentStatus } from './entities/enrollment.entity';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { User, UserStatus } from '../users/entities/user.entity';
import { Subscription } from '../subscription/entities/subscription.entity';

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
  ) {}

  async create(dto: CreateEnrollmentDto): Promise<Enrollment> {
    // Validate student exists and is not banned
    const student = await this.userRepository.findOne({
      where: { id: dto.studentId, role: 'STUDENT' as any },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    if (student.status === UserStatus.BANNED) {
      throw new ConflictException('Student is banned');
    }

    // Check for existing active enrollment
    const existing = await this.enrollmentRepository.findOne({
      where: {
        studentId: dto.studentId,
        courseId: dto.courseId,
        status: EnrollmentStatus.ACTIVE,
      },
    });
    if (existing) {
      throw new ConflictException('Student already has an active enrollment for this course');
    }

    const enrollment = this.enrollmentRepository.create({
      studentId: dto.studentId,
      courseId: dto.courseId,
      gradePricingId: dto.gradePricingId,
      enrolledAt: new Date(),
    });

    return this.enrollmentRepository.save(enrollment);
  }

  async findById(id: string): Promise<Enrollment> {
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id },
      relations: ['student', 'course', 'course.teacher', 'gradePricing'],
    });
    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }
    return enrollment;
  }

  async findActiveByStudentAndCourse(studentId: string, courseId: string): Promise<Enrollment | null> {
    return this.enrollmentRepository.findOne({
      where: {
        studentId,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      },
    });
  }

  async cancelEnrollment(id: string): Promise<Enrollment> {
    const enrollment = await this.findById(id);
    if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new ConflictException('Only active enrollments can be cancelled');
    }
    enrollment.status = EnrollmentStatus.CANCELLED;
    enrollment.cancelledAt = new Date();
    return this.enrollmentRepository.save(enrollment);
  }

  async listByStudent(studentId: string): Promise<Enrollment[]> {
    return this.enrollmentRepository.find({
      where: { studentId },
      relations: ['course', 'gradePricing'],
      order: { enrolledAt: 'DESC' },
    });
  }

  async listByCourse(courseId: string): Promise<Enrollment[]> {
    return this.enrollmentRepository.find({
      where: { courseId, status: EnrollmentStatus.ACTIVE },
      relations: ['student', 'gradePricing'],
      order: { enrolledAt: 'DESC' },
    });
  }

  async findWithSubscription(enrollmentId: string): Promise<Enrollment | null> {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const enrollment = await this.enrollmentRepository
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.student', 'student')
      .leftJoinAndSelect('e.course', 'course')
      .leftJoinAndSelect('course.teacher', 'teacher')
      .leftJoinAndSelect('e.gradePricing', 'gradePricing')
      .leftJoinAndSelect(
        'e.subscriptions',
        'sub',
        'sub.month = :month AND sub.year = :year',
        { month, year }
      )
      .where('e.id = :enrollmentId', { enrollmentId })
      .getOne();

    return enrollment;
  }
}