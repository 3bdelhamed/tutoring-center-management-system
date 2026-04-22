import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Enrollment } from '../../enrollment/entities/enrollment.entity';
import { Subscription } from '../../subscription/entities/subscription.entity';
import { User } from '../../users/entities/user.entity';

@Entity('attendances')
@Unique(['enrollmentId', 'attendedAt'])
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  enrollmentId: string;

  @ManyToOne(() => Enrollment)
  @JoinColumn({ name: 'enrollmentId' })
  enrollment: Enrollment;

  @Column({ type: 'uuid' })
  subscriptionId: string;

  @ManyToOne(() => Subscription)
  @JoinColumn({ name: 'subscriptionId' })
  subscription: Subscription;

  @Column({ type: 'date' })
  attendedAt: string;

  @Column({ default: false })
  isOverride: boolean;

  @Column({ type: 'varchar', nullable: true })
  overrideReason: string;

  @Column({ type: 'uuid' })
  recordedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'recordedById' })
  recordedBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
