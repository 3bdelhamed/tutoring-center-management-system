import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Enrollment } from '../../enrollment/entities/enrollment.entity';

export enum SubscriptionStatus {
  NOT_STARTED = 'NOT_STARTED',
  GRACE = 'GRACE',
  PARTIAL = 'PARTIAL',
  ACTIVE = 'ACTIVE',
  BLOCKED = 'BLOCKED',
  CANCELLED = 'CANCELLED',
}

@Entity('subscriptions')
@Unique(['enrollmentId', 'month', 'year'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  enrollmentId: string;

  @ManyToOne(() => Enrollment)
  @JoinColumn({ name: 'enrollmentId' })
  enrollment: Enrollment;

  @Column({ type: 'int' })
  month: number;

  @Column({ type: 'int' })
  year: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  requiredAmount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  paidAmount: number;

  @Column({ type: 'int' })
  graceDays: number;

  @Column({ type: 'date' })
  graceDeadline: string;

  @Column({ type: 'enum', enum: SubscriptionStatus, enumName: 'subscription_status_enum' })
  status: SubscriptionStatus;

  @Column({ type: 'timestamp', nullable: true })
  cancelledAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
