import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendanceService } from './attendance.service';
import { EntryOrchestrator } from './orchestrators/entry.orchestrator';
import { AttendanceController } from './attendance.controller';
import { Attendance } from './entities/attendance.entity';
import { Subscription } from '../subscription/entities/subscription.entity';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { SubscriptionModule } from '../subscription/subscription.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Attendance, Subscription]),
    EnrollmentModule,
    SubscriptionModule,
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService, EntryOrchestrator],
  exports: [AttendanceService],
})
export class AttendanceModule {}