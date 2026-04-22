// src/modules/enrollment/entities/enrollment.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Course } from '../../courses/entities/course.entity';
import { GradePricing } from '../../courses/entities/grade-pricing.entity';
import { Subscription } from '../../subscription/entities/subscription.entity'; // ← ADD THIS IMPORT

export enum EnrollmentStatus {
  ACTIVE = 'ACTIVE',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

@Entity('enrollments')
export class Enrollment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  studentId: string;
  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'uuid' })
  courseId: string;
  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column({ type: 'uuid' })
  gradePricingId: string;
  @ManyToOne(() => GradePricing)
  @JoinColumn({ name: 'gradePricingId' })
  gradePricing: GradePricing;

  @Column({
    type: 'enum',
    enum: EnrollmentStatus,
    enumName: 'enrollment_status_enum',
    default: EnrollmentStatus.ACTIVE,
  })
  status: EnrollmentStatus;

  @Column({ type: 'timestamp' })
  enrolledAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  cancelledAt: Date;

  // ✅ ADD THIS RELATION (for the enrollment.service.ts query to work):
  @OneToMany(() => Subscription, (sub) => sub.enrollment)
  subscriptions: Subscription[];
}
