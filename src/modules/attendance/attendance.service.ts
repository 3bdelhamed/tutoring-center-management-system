import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Attendance } from './entities/attendance.entity';

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance)
    private attendanceRepository: Repository<Attendance>,
  ) {}

  async findByEnrollmentAndDate(enrollmentId: string, date: string): Promise<Attendance | null> {
    return this.attendanceRepository.findOne({
      where: { enrollmentId, attendedAt: date },
    });
  }

  async recordAttendance(data: {
    enrollmentId: string;
    subscriptionId: string;
    attendedAt: string;
    isOverride: boolean;
    overrideReason: string | null;
    recordedById: string;
  }): Promise<Attendance> {
    const attendance = this.attendanceRepository.create({
      enrollmentId: data.enrollmentId,
      subscriptionId: data.subscriptionId,
      attendedAt: data.attendedAt,
      isOverride: data.isOverride,
      overrideReason: data.overrideReason ?? undefined,
      recordedById: data.recordedById,
    });
    return this.attendanceRepository.save(attendance);
  }

  async listBySubscription(subscriptionId: string): Promise<Attendance[]> {
    return this.attendanceRepository.find({
      where: { subscriptionId },
      order: { attendedAt: 'DESC' },
    });
  }

  async listByEnrollment(enrollmentId: string, month?: number, year?: number): Promise<Attendance[]> {
    const query = this.attendanceRepository
      .createQueryBuilder('a')
      .where('a.enrollmentId = :enrollmentId', { enrollmentId });

    if (month && year) {
      query.andWhere('EXTRACT(MONTH FROM a.attendedAt) = :month', { month });
      query.andWhere('EXTRACT(YEAR FROM a.attendedAt) = :year', { year });
    }

    return query.orderBy('a.attendedAt', 'DESC').getMany();
  }

  async hasAnyAttendance(subscriptionId: string): Promise<boolean> {
    const count = await this.attendanceRepository.count({
      where: { subscriptionId },
    });
    return count > 0;
  }
}