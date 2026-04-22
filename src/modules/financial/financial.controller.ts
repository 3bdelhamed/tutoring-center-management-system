import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { FinancialService } from './financial.service';
import { FinancialOrchestrator } from './orchestrators/financial.orchestrator';
import { WithdrawalDto } from './dto/withdrawal.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload.interface';

@Controller('financial')
export class FinancialController {
  constructor(
    private financialService: FinancialService,
    private financialOrchestrator: FinancialOrchestrator,
  ) {}

  @Post('withdrawals')
  @Roles(Role.ADMIN)
  async processWithdrawal(
    @Body() dto: WithdrawalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!user?.userId) {
      throw new UnauthorizedException('User not authenticated');
    }
    return this.financialOrchestrator.processWithdrawal(
      dto.teacherId,
      dto.amount,
      user.userId,
      dto.note,
    );
  }

  @Get('teacher/:teacherId')
  @Roles(Role.ADMIN, Role.TEACHER)
  async getTeacherBalance(
    @Param('teacherId') teacherId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    if (user.role === Role.TEACHER && user.userId !== teacherId) {
      throw new ForbiddenException('You can only view your own balance');
    }

    const tf = await this.financialService.getTeacherFinancial(teacherId);
    return {
      teacherId,
      totalEarned: Number(tf.totalEarned),
      totalWithdrawn: Number(tf.totalWithdrawn),
      teacherBalance: Number(tf.totalEarned) - Number(tf.totalWithdrawn),
    };
  }

  @Get('safe')
  @Roles(Role.ADMIN)
  async getSafeBalance() {
    const safe = await this.financialService.getSafe();
    return {
      totalCollected: Number(safe.totalCollected),
      totalWithdrawn: Number(safe.totalWithdrawn),
      safeBalance: Number(safe.totalCollected) - Number(safe.totalWithdrawn),
    };
  }

  @Get('reports/daily')
  @Roles(Role.ADMIN)
  async getDailyReport(@Query('date') date?: string) {
    const reportDate = date || new Date().toISOString().split('T')[0];
    const summary = await this.financialService.getDailySummary(reportDate);
    const safeBalance = await this.financialService.getSafeBalance();

    return {
      date: reportDate,
      ...summary,
      safeBalance,
    };
  }
}
