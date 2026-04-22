import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateGradePricingDto } from './dto/create-grade-pricing.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/types/roles.enum';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @Roles(Role.ADMIN)
  async createCourse(@Body() dto: CreateCourseDto) {
    return this.coursesService.createCourse(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.RECEPTION, Role.TEACHER)
  async listActive() {
    return this.coursesService.listActive();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.RECEPTION, Role.TEACHER)
  async findOne(@Param('id') id: string) {
    return this.coursesService.findById(id);
  }

  @Post(':id/pricing')
  @Roles(Role.ADMIN)
  async createPricing(
    @Param('id') courseId: string,
    @Body() dto: CreateGradePricingDto,
  ) {
    return this.coursesService.createGradePricing({ ...dto, courseId });
  }

  @Get(':id/pricing')
  @Roles(Role.ADMIN, Role.RECEPTION)
  async listPricings(@Param('id') courseId: string) {
    return this.coursesService.listPricingsByCourse(courseId);
  }
}
