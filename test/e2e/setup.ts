// test/e2e/setup.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { APP_GUARD } from '@nestjs/core';
import request from 'supertest';
import * as bcrypt from 'bcrypt';

import { User, UserStatus } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import { Enrollment } from '../../src/modules/enrollment/entities/enrollment.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../src/modules/subscription/entities/subscription.entity';
import { Payment } from '../../src/modules/payment/entities/payment.entity';
import { Attendance } from '../../src/modules/attendance/entities/attendance.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Withdrawal } from '../../src/modules/financial/entities/withdrawal.entity';
import { AuthModule } from '../../src/modules/auth/auth.module';
import { UsersModule } from '../../src/modules/users/users.module';
import { CoursesModule } from '../../src/modules/courses/courses.module';
import { EnrollmentModule } from '../../src/modules/enrollment/enrollment.module';
import { SubscriptionModule } from '../../src/modules/subscription/subscription.module';
import { AttendanceModule } from '../../src/modules/attendance/attendance.module';
import { PaymentModule } from '../../src/modules/payment/payment.module';
import { FinancialModule } from '../../src/modules/financial/financial.module';
import { Role } from '../../src/common/types/roles.enum';
import { JwtAuthGuard } from '../../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';

export const E2E_ENTITIES = [
  User,
  Course,
  GradePricing,
  Enrollment,
  Subscription,
  Payment,
  Attendance,
  TeacherFinancial,
  Safe,
  Withdrawal,
];

export interface TestContext {
  app: INestApplication;
  dataSource: DataSource;
  server: any;
}

export interface SeededUsers {
  admin: User;
  reception: User;
  assistant: User;
  teacher: User;
  student: User;
}

export interface SeededUsersWithTokens extends SeededUsers {
  adminToken: string;
  receptionToken: string;
  assistantToken: string;
  teacherToken: string;
  studentToken: string;
  adminId: string;
  receptionId: string;
}

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgres://postgres:test@localhost:5433/tcms_test';

export async function buildE2EApp(): Promise<TestContext> {
  process.env.DATABASE_URL = TEST_DB_URL;

  const module: TestingModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true }),
      TypeOrmModule.forRoot({
        type: 'postgres',
        url: TEST_DB_URL,
        entities: E2E_ENTITIES,
        synchronize: true,
        dropSchema: true,
        logging: false,
      }),
      AuthModule,
      UsersModule,
      CoursesModule,
      EnrollmentModule,
      SubscriptionModule,
      AttendanceModule,
      PaymentModule,
      FinancialModule,
    ],
    providers: [
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
    ],
  }).compile();

  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors();
  await app.init();

  return {
    app,
    dataSource: module.get(DataSource),
    server: app.getHttpServer(),
  };
}

export async function truncateAll(dataSource: DataSource): Promise<void> {
  const tables = [
    'withdrawals',
    'safe',
    'teacher_financials',
    'payments',
    'attendances',
    'subscriptions',
    'enrollments',
    'grade_pricing',
    'courses',
    'users',
  ];
  await dataSource.query(`TRUNCATE TABLE ${tables.join(', ')} CASCADE;`);
}

export async function createUser(
  dataSource: DataSource,
  overrides: Partial<User> & { password: string },
): Promise<User> {
  const repo = dataSource.getRepository(User);
  const hashed = await bcrypt.hash(overrides.password, 10);
  return repo.save({
    fullName: 'Test',
    phone: '0000000000',
    role: Role.STUDENT,
    status: UserStatus.ACTIVE,
    ...overrides,
    password: hashed,
  } as User);
}

export async function loginAndGetToken(
  server: any,
  phone: string,
  password: string,
): Promise<string> {
  const res = await request(server)
    .post('/auth/login')
    .send({ phone, password })
    .expect(200);
  return res.body.accessToken;
}

/**
 * Seed one user of EVERY role into the database.
 * All have password 'pass' and status ACTIVE.
 */
export async function seedAllUsers(
  dataSource: DataSource,
): Promise<SeededUsers> {
  const admin = await createUser(dataSource, {
    fullName: 'Admin User',
    phone: '0000000001',
    password: 'pass',
    role: Role.ADMIN,
    status: UserStatus.ACTIVE,
  });

  const reception = await createUser(dataSource, {
    fullName: 'Reception User',
    phone: '0000000002',
    password: 'pass',
    role: Role.RECEPTION,
    status: UserStatus.ACTIVE,
  });

  const assistant = await createUser(dataSource, {
    fullName: 'Assistant User',
    phone: '0000000003',
    password: 'pass',
    role: Role.ASSISTANT,
    status: UserStatus.ACTIVE,
  });

  const teacher = await createUser(dataSource, {
    fullName: 'Teacher User',
    phone: '0000000004',
    password: 'pass',
    role: Role.TEACHER,
    status: UserStatus.ACTIVE,
  });

  const student = await createUser(dataSource, {
    fullName: 'Student User',
    phone: '0000000005',
    password: 'pass',
    role: Role.STUDENT,
    status: UserStatus.ACTIVE,
  });

  return { admin, reception, assistant, teacher, student };
}

/**
 * Seed all user types AND get their JWT tokens.
 * Single call replaces the 4-5 createUser + loginAndGetToken calls
 * that every spec file was doing individually.
 */
export async function seedAllUsersWithTokens(
  server: any,
  dataSource: DataSource,
): Promise<SeededUsersWithTokens> {
  const users = await seedAllUsers(dataSource);

  const [
    adminToken,
    receptionToken,
    assistantToken,
    teacherToken,
    studentToken,
  ] = await Promise.all([
    loginAndGetToken(server, users.admin.phone, 'pass'),
    loginAndGetToken(server, users.reception.phone, 'pass'),
    loginAndGetToken(server, users.assistant.phone, 'pass'),
    loginAndGetToken(server, users.teacher.phone, 'pass'),
    loginAndGetToken(server, users.student.phone, 'pass'),
  ]);

  return {
    ...users,
    adminToken,
    receptionToken,
    assistantToken,
    teacherToken,
    studentToken,
  };
}

/**
 * Seed a full course + pricing + enrollment + subscription chain
 * for a given teacher and student.
 */
export async function seedCourseEnrollment(
  dataSource: DataSource,
  teacherId: string,
  studentId: string,
  overrides?: {
    subject?: string;
    grade?: string;
    price?: number;
    graceDays?: number;
    centerSharePercent?: number;
  },
): Promise<{
  course: Course;
  pricing: GradePricing;
  enrollment: Enrollment;
  subscription: Subscription;
}> {
  const courseRepo = dataSource.getRepository(Course);
  const pricingRepo = dataSource.getRepository(GradePricing);
  const enrollmentRepo = dataSource.getRepository(Enrollment);
  const subscriptionRepo = dataSource.getRepository(Subscription);

  const price = overrides?.price ?? 1000;
  const graceDays = overrides?.graceDays ?? 5;
  const centerSharePercent = overrides?.centerSharePercent ?? 20;

  const course = await courseRepo.save({
    subject: overrides?.subject ?? 'Mathematics',
    teacherId,
    isActive: true,
  });

  const pricing = await pricingRepo.save({
    courseId: course.id,
    grade: overrides?.grade ?? 'Grade 10',
    price,
    graceDays,
    centerSharePercent,
  });

  const enrollment = await enrollmentRepo.save({
    studentId,
    courseId: course.id,
    gradePricingId: pricing.id,
    enrolledAt: new Date(),
  });

  const now = new Date();
  // FIX: Use now.getMonth() (0-indexed) for Date constructor, then add graceDays
  const graceDeadline = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + graceDays,
  );

  const subscription = await subscriptionRepo.save({
    enrollmentId: enrollment.id,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    requiredAmount: price,
    paidAmount: 0,
    graceDays,
    graceDeadline: graceDeadline.toISOString().split('T')[0],
    status: SubscriptionStatus.NOT_STARTED, // FIX: Use proper enum instead of 'NOT_STARTED' as any
  });

  return { course, pricing, enrollment, subscription };
}

/**
 * Seed teacher financial record + safe record (required for financial operations).
 */
export async function seedFinancialRecords(
  dataSource: DataSource,
  teacherId: string,
  earned: number = 0,
  safeCollected: number = 0,
): Promise<{ teacherFinancial: TeacherFinancial; safe: Safe }> {
  const tfRepo = dataSource.getRepository(TeacherFinancial);
  const safeRepo = dataSource.getRepository(Safe);

  const teacherFinancial = await tfRepo.save({
    teacherId,
    totalEarned: earned,
    totalWithdrawn: 0,
  });

  const safe = await safeRepo.save({
    totalCollected: safeCollected,
    totalWithdrawn: 0,
  });

  return { teacherFinancial, safe };
}

/**
 * Seed only course + pricing (NO enrollment/subscription).
 * Use this when the test will create the enrollment via the API.
 */
export async function seedCourseAndPricing(
  dataSource: DataSource,
  teacherId: string,
  overrides?: {
    subject?: string;
    grade?: string;
    price?: number;
    graceDays?: number;
    centerSharePercent?: number;
  },
): Promise<{ course: Course; pricing: GradePricing }> {
  const courseRepo = dataSource.getRepository(Course);
  const pricingRepo = dataSource.getRepository(GradePricing);

  const price = overrides?.price ?? 1000;
  const graceDays = overrides?.graceDays ?? 5;
  const centerSharePercent = overrides?.centerSharePercent ?? 20;

  const course = await courseRepo.save({
    subject: overrides?.subject ?? 'Mathematics',
    teacherId,
    isActive: true,
  });

  const pricing = await pricingRepo.save({
    courseId: course.id,
    grade: overrides?.grade ?? 'Grade 10',
    price,
    graceDays,
    centerSharePercent,
  });

  return { course, pricing };
}
