import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { EntryOrchestrator } from './orchestrators/entry.orchestrator';
import { ScanEntryDto } from './dto/scan-entry.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/types/jwt-payload.interface';

@Controller('attendance')
export class AttendanceController {
  constructor(
    private attendanceService: AttendanceService,
    private entryOrchestrator: EntryOrchestrator,
  ) {}

  @Post('scan')
  @Roles(Role.ADMIN, Role.RECEPTION, Role.ASSISTANT)
  async scan(@Body() dto: ScanEntryDto, @CurrentUser() user: JwtPayload) {
    // ASSISTANT cannot override attendance
    if (user.role === Role.ASSISTANT && dto.isOverride) {
      throw new ForbiddenException('Assistants cannot override attendance');
    }

    return this.entryOrchestrator.processEntry(
      dto.enrollmentId,
      user.userId,
      dto.isOverride || false,
      dto.overrideReason || null,
    );
  }

  @Get('enrollment/:enrollmentId')
  @Roles(Role.ADMIN, Role.RECEPTION, Role.TEACHER)
  async listByEnrollment(
    @Param('enrollmentId') enrollmentId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return {
      enrollmentId,
      records: await this.attendanceService.listByEnrollment(
        enrollmentId,
        month ? parseInt(month) : undefined,
        year ? parseInt(year) : undefined,
      ),
    };
  }
}
