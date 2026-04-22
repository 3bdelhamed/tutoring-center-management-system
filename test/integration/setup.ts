// test/integration/setup.ts
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { DataSource } from 'typeorm';

import { User } from '../../src/modules/users/entities/user.entity';
import { Course } from '../../src/modules/courses/entities/course.entity';
import { GradePricing } from '../../src/modules/courses/entities/grade-pricing.entity';
import { Enrollment } from '../../src/modules/enrollment/entities/enrollment.entity';
import { Subscription } from '../../src/modules/subscription/entities/subscription.entity';
import { Payment } from '../../src/modules/payment/entities/payment.entity';
import { Attendance } from '../../src/modules/attendance/entities/attendance.entity';
import { TeacherFinancial } from '../../src/modules/financial/entities/teacher-financial.entity';
import { Safe } from '../../src/modules/financial/entities/safe.entity';
import { Withdrawal } from '../../src/modules/financial/entities/withdrawal.entity';

export const INTEGRATION_ENTITIES = [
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

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgres://postgres:test@localhost:5433/tcms_test';

export async function buildTestModule(options: {
  imports: any[];
}): Promise<TestingModule> {
  // CRITICAL: Set DATABASE_URL so any module reading it gets the test DB
  process.env.DATABASE_URL = TEST_DB_URL;

  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true }),
      TypeOrmModule.forRoot({
        type: 'postgres',
        url: TEST_DB_URL,
        entities: INTEGRATION_ENTITIES,
        synchronize: true,
        dropSchema: true,
        logging: false,
      }),
      ...options.imports,
    ],
  }).compile();
}

export async function truncateTables(dataSource: DataSource): Promise<void> {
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
