import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('safe')
export class Safe {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalCollected: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalWithdrawn: number;

  @UpdateDateColumn()
  updatedAt: Date;
}
