import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { EntryOrchestrator } from './entry.orchestrator';
import { EnrollmentService } from '../../enrollment/enrollment.service';
import { SubscriptionService } from '../../subscription/subscription.service';
import { AttendanceService } from '../attendance.service';
import { EnrollmentStatus } from '../../enrollment/entities/enrollment.entity';
import { SubscriptionStatus } from '../../subscription/entities/subscription.entity';
import {
  DuplicateAttendanceError,
  AccessDeniedError,
  OverrideReasonRequiredError,
} from '../../../common/exceptions/business.exceptions';

describe('EntryOrchestrator', () => {
  let orchestrator: EntryOrchestrator;
  let enrollmentService: jest.Mocked<any>;
  let subscriptionService: jest.Mocked<any>;
  let attendanceService: jest.Mocked<any>;
  let dataSource: { transaction: jest.Mock };

  const mockEnrollment = {
    id: 'enr-1',
    status: EnrollmentStatus.ACTIVE,
    course: { id: 'c-1' },
  } as any;

  const mockSubscription = {
    id: 'sub-1',
    enrollmentId: 'enr-1',
    paidAmount: 0,
    requiredAmount: 500,
    graceDeadline: '2099-12-31',
    status: SubscriptionStatus.NOT_STARTED,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EntryOrchestrator,
        { provide: EnrollmentService, useValue: { findById: jest.fn() } },
        {
          provide: SubscriptionService,
          useValue: { findOrCreateForCurrentMonth: jest.fn() },
        },
        {
          provide: AttendanceService,
          useValue: {
            findByEnrollmentAndDate: jest.fn(),
            hasAnyAttendance: jest.fn(),
          },
        },
        { provide: DataSource, useValue: { transaction: jest.fn() } },
      ],
    }).compile();

    orchestrator = module.get<EntryOrchestrator>(EntryOrchestrator);
    enrollmentService = module.get(EnrollmentService);
    subscriptionService = module.get(SubscriptionService);
    attendanceService = module.get(AttendanceService);
    dataSource = module.get(DataSource);
  });

  it('Scenario B: Student allowed before grace (Status -> GRACE)', async () => {
    enrollmentService.findById.mockResolvedValue(mockEnrollment);
    attendanceService.findByEnrollmentAndDate.mockResolvedValue(null);
    subscriptionService.findOrCreateForCurrentMonth.mockResolvedValue(
      mockSubscription,
    );
    attendanceService.hasAnyAttendance.mockResolvedValue(false);

    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockSubscription),
      create: jest.fn().mockReturnValue({ id: 'att-1' }),
      save: jest.fn().mockImplementation(async (entity) => entity),
      update: jest.fn(),
    };

    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    const result = await orchestrator.processEntry(
      'enr-1',
      'user-1',
      false,
      null,
    );
    expect(result.allowed).toBe(true);
    expect(result.overridden).toBe(false);
    expect(result.status).toBe(SubscriptionStatus.GRACE);
  });

  it('Scenario A: Student blocked after grace', async () => {
    const blockedSub = { ...mockSubscription, graceDeadline: '2020-01-01' };
    enrollmentService.findById.mockResolvedValue(mockEnrollment);
    attendanceService.findByEnrollmentAndDate.mockResolvedValue(null);
    subscriptionService.findOrCreateForCurrentMonth.mockResolvedValue(
      blockedSub,
    );
    attendanceService.hasAnyAttendance.mockResolvedValue(true);

    await expect(
      orchestrator.processEntry('enr-1', 'user-1', false, null),
    ).rejects.toThrow(AccessDeniedError);
  });

  it('Duplicate scan same day -> 409 error', async () => {
    enrollmentService.findById.mockResolvedValue(mockEnrollment);
    attendanceService.findByEnrollmentAndDate.mockResolvedValue({
      id: 'att-old',
    } as any);
    await expect(
      orchestrator.processEntry('enr-1', 'user-1', false, null),
    ).rejects.toThrow(DuplicateAttendanceError);
  });

  it('Override by admin on blocked student -> allowed', async () => {
    const blockedSub = { ...mockSubscription, graceDeadline: '2020-01-01' };
    enrollmentService.findById.mockResolvedValue(mockEnrollment);
    attendanceService.findByEnrollmentAndDate.mockResolvedValue(null);
    subscriptionService.findOrCreateForCurrentMonth.mockResolvedValue(
      blockedSub,
    );
    attendanceService.hasAnyAttendance.mockResolvedValue(true);

    const mockManager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(blockedSub),
      create: jest.fn().mockReturnValue({ id: 'att-1' }),
      save: jest.fn().mockImplementation(async (entity) => entity),
      update: jest.fn(),
    };
    dataSource.transaction.mockImplementation(async (cb) =>
      cb(mockManager as any),
    );

    const result = await orchestrator.processEntry(
      'enr-1',
      'admin-1',
      true,
      'Admin override',
    );
    expect(result.allowed).toBe(true);
    expect(result.overridden).toBe(true);
  });

  it('Override without reason -> throws error', async () => {
    const blockedSub = { ...mockSubscription, graceDeadline: '2020-01-01' };
    enrollmentService.findById.mockResolvedValue(mockEnrollment);
    attendanceService.findByEnrollmentAndDate.mockResolvedValue(null);
    subscriptionService.findOrCreateForCurrentMonth.mockResolvedValue(
      blockedSub,
    );
    attendanceService.hasAnyAttendance.mockResolvedValue(true);

    await expect(
      orchestrator.processEntry('enr-1', 'admin-1', true, null),
    ).rejects.toThrow(OverrideReasonRequiredError);
  });
});
