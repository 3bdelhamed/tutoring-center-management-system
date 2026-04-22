import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { EntryOrchestrator } from './orchestrators/entry.orchestrator';

describe('AttendanceController', () => {
  let controller: AttendanceController;
  let attendanceService: jest.Mocked<any>;
  let entryOrchestrator: jest.Mocked<any>;

  beforeEach(async () => {
    attendanceService = { listByEnrollment: jest.fn() };
    entryOrchestrator = { processEntry: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AttendanceController],
      providers: [
        { provide: AttendanceService, useValue: attendanceService },
        { provide: EntryOrchestrator, useValue: entryOrchestrator },
      ],
    }).compile();

    controller = module.get<AttendanceController>(AttendanceController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
