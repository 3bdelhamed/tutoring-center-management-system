import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentService } from './payment.service';
import { PaymentOrchestrator } from './orchestrators/payment.orchestrator';
import { PaymentController } from './payment.controller';
import { Payment } from './entities/payment.entity';
import { Enrollment } from '../enrollment/entities/enrollment.entity';
import { Subscription } from '../subscription/entities/subscription.entity';
import { TeacherFinancial } from '../financial/entities/teacher-financial.entity';
import { Safe } from '../financial/entities/safe.entity';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { FinancialModule } from '../financial/financial.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Enrollment, Subscription, TeacherFinancial, Safe]),
    EnrollmentModule,
    SubscriptionModule,
    FinancialModule,
  ],
  controllers: [PaymentController],
  providers: [PaymentService, PaymentOrchestrator],
  exports: [PaymentService],
})
export class PaymentModule {}