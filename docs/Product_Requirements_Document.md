# 2. Product Requirements Document (PRD)

## Overview

TCMS is a RESTful API backend that automates the administrative and financial operations of a tutoring center. It enforces business rules around payment grace periods, attendance gating, and automatic revenue distribution between teachers and the center.

## Objectives

1. Replace manual student registration and payment tracking with a digital system
2. Prevent unauthorized attendance through automated subscription status checks
3. Automate revenue sharing calculations between teachers and the center
4. Provide real-time financial reporting and audit trails
5. Enforce strict role-based access to sensitive financial and student data

## User Roles

See Section 1 (User Roles). The system assumes a single-center deployment with 5 distinct personas.

## Features

### F1: Authentication & Authorization
- JWT token generation with configurable expiration
- Global authentication guard with `@Public()` decorator bypass
- Global roles guard with `@Roles()` decorator
- Password hashing using bcrypt (salt rounds: 10)

### F2: User Lifecycle Management
- Student registration defaults to REGISTERED status; requires activation
- Non-student roles default to ACTIVE status
- Ban/unban capability with status persistence
- Phone number uniqueness enforcement

### F3: Course & Pricing Configuration
- Course creation with teacher validation (must be ACTIVE TEACHER)
- Grade-based pricing: price, graceDays, centerSharePercent
- Duplicate grade prevention per course

### F4: Enrollment Management
- Active enrollment uniqueness per student+course combination
- Banned student enrollment prevention
- Cancellation with timestamp audit

### F5: Subscription Engine
- Auto-creation of monthly subscriptions on first activity
- Grace deadline calculation: enrollment date + graceDays, or 1st of month + graceDays
- Status state machine driven by payment amount, attendance history, and grace deadline

### F6: Attendance Gating
- Duplicate scan prevention per enrollment per calendar day
- Override capability for blocked students (requires reason; Assistants prohibited)
- Real-time subscription status update upon successful scan

### F7: Payment Processing
- Batch payment recording (1-50 items per request)
- Overpayment capping to required amount
- Automatic revenue split based on `centerSharePercent`
- Financial ledger updates: TeacherFinancial.totalEarned, Safe.totalCollected

### F8: Financial Withdrawals
- Withdrawal amount validation against teacher balance
- Pessimistic write locking on TeacherFinancial and Safe records
- Re-validation of balance inside transaction to prevent race conditions
- Safe balance reduction on withdrawal

## Functional Requirements

| ID | Requirement |
|----|-------------|
| FR-01 | The system shall authenticate users via phone number and password |
| FR-02 | The system shall reject login attempts for users with BANNED status |
| FR-03 | The system shall enforce that only ADMIN and RECEPTION can create users |
| FR-04 | The system shall enforce that RECEPTION can only register STUDENT roles |
| FR-05 | The system shall enforce unique phone numbers across all users |
| FR-06 | The system shall validate that course teachers exist and have TEACHER role |
| FR-07 | The system shall prevent duplicate grade pricing for the same course and grade |
| FR-08 | The system shall prevent duplicate active enrollments for the same student and course |
| FR-09 | The system shall auto-create a subscription for the current month if none exists |
| FR-10 | The system shall calculate grace deadline based on enrollment date or 1st of month |
| FR-11 | The system shall block attendance entry for students with expired grace and zero payment |
| FR-12 | The system shall allow ADMIN to override blocked attendance with a mandatory reason |
| FR-13 | The system shall prevent duplicate attendance records for the same enrollment on the same day |
| FR-14 | The system shall cap payment amounts to the remaining subscription balance |
| FR-15 | The system shall calculate teacher share and center share based on `centerSharePercent` |
| FR-16 | The system shall update subscription status to ACTIVE when paidAmount >= requiredAmount |
| FR-17 | The system shall reject withdrawals exceeding the teacher's earned balance |
| FR-18 | The system shall use database transactions with pessimistic locking for withdrawals |
| FR-19 | The system shall provide daily financial summaries aggregating payments and withdrawals |
| FR-20 | The system shall return structured error responses with status code, message, and timestamp |

## Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-01 | API response time shall not exceed 2 seconds for 95th percentile under normal load |
| NFR-02 | The system shall support concurrent payment processing without data corruption |
| NFR-03 | Passwords shall be hashed using bcrypt with a minimum of 10 salt rounds |
| NFR-04 | JWT tokens shall have a configurable expiration (default: 24 hours) |
| NFR-05 | The system shall run on Node.js 18+ with PostgreSQL 15+ |
| NFR-06 | Database schema changes shall be managed via TypeORM migrations |
| NFR-07 | The system shall provide CORS support for frontend integration |
| NFR-08 | All endpoints shall return consistent JSON error structures |
| NFR-09 | The system shall be deployable via Docker Compose |
| NFR-10 | Test suite shall achieve minimum 80% coverage on critical business paths |

## Assumptions

1. Single tutoring center deployment (no multi-tenant requirements)
2. All monetary values are in a single currency (no currency conversion)
3. Attendance scanning occurs once per day per student
4. Teachers are paid via center safe withdrawals only (no external payment gateways)
5. Grace periods are fixed per grade pricing and do not change mid-month
6. The system operates in a single timezone context (server-local time)

---
