import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UnauthorizedException,
} from '@nestjs/common';
import { PaymentService } from './payment.service';
import { PaymentOrchestrator } from './orchestrators/payment.orchestrator';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload.interface';
@Controller('payments')
export class PaymentController {
  constructor(
    private paymentService: PaymentService,
    private paymentOrchestrator: PaymentOrchestrator,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.RECEPTION)
  async recordPayment(
    @Body() dto: RecordPaymentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user?.userId) {
      throw new UnauthorizedException('User not authenticated');
    }
    return this.paymentOrchestrator.processPayments(dto.payments, user.userId);
  }

  @Get('enrollment/:enrollmentId')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async listByEnrollment(@Param('enrollmentId') enrollmentId: string) {
    return {
      enrollmentId,
      payments: await this.paymentService.listByEnrollment(enrollmentId),
    };
  }
}
