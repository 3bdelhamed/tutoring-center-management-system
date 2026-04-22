import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinancialService } from './financial.service';
import { FinancialOrchestrator } from './orchestrators/financial.orchestrator';
import { FinancialController } from './financial.controller';
import { TeacherFinancial } from './entities/teacher-financial.entity';
import { Withdrawal } from './entities/withdrawal.entity';
import { Safe } from './entities/safe.entity';
import { Payment } from '../payment/entities/payment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TeacherFinancial, Withdrawal, Safe, Payment])],
  controllers: [FinancialController],
  providers: [FinancialService, FinancialOrchestrator],
  exports: [FinancialService],
})
export class FinancialModule {}