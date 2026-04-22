import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';

@Controller('enrollments')
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post()
  @Roles(Role.ADMIN, Role.RECEPTION)
  async create(@Body() dto: CreateEnrollmentDto) {
    return this.enrollmentService.create(dto);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.RECEPTION, Role.TEACHER)
  async findOne(@Param('id') id: string) {
    return this.enrollmentService.findWithSubscription(id);
  }

  @Get('student/:studentId')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async listByStudent(@Param('studentId') studentId: string) {
    return this.enrollmentService.listByStudent(studentId);
  }

  @Get('course/:courseId')
  @Roles(Role.ADMIN, Role.RECEPTION, Role.TEACHER)
  async listByCourse(@Param('courseId') courseId: string) {
    return this.enrollmentService.listByCourse(courseId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async cancel(@Param('id') id: string) {
    return this.enrollmentService.cancelEnrollment(id);
  }
}
