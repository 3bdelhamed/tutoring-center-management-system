import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Course } from './course.entity';

@Entity('grade_pricing')
@Unique(['courseId', 'grade'])
export class GradePricing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column()
  grade: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'int' })
  graceDays: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  centerSharePercent: number;

  @CreateDateColumn()
  createdAt: Date;
}
