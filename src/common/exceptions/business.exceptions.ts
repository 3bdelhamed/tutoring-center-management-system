import { HttpException, HttpStatus } from '@nestjs/common';

export class InvalidEnrollmentError extends HttpException {
  constructor(message = 'Invalid or inactive enrollment') {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY);
  }
}

export class DuplicateAttendanceError extends HttpException {
  constructor() {
    super('Attendance already recorded for this enrollment today', HttpStatus.CONFLICT);
  }
}

export class AccessDeniedError extends HttpException {
  constructor(status: string, graceDeadline?: string) {
    super(
      {
        message: 'Access denied',
        reason: status,
        graceDeadline,
      },
      HttpStatus.FORBIDDEN,
    );
  }
}

export class InvalidAmountError extends HttpException {
  constructor(message = 'Invalid amount') {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY);
  }
}

export class InsufficientBalanceError extends HttpException {
  constructor(teacherBalance: number) {
    super(
      {
        message: 'Insufficient teacher balance',
        teacherBalance,
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class OverrideReasonRequiredError extends HttpException {
  constructor() {
    super('Override reason is required when overriding blocked access', HttpStatus.BAD_REQUEST);
  }
}