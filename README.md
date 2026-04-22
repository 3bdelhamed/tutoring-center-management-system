# TCMS - Tutoring Center Management System

A production-ready NestJS backend API for managing tutoring center operations including student enrollment, course pricing, attendance gating, payment processing with automatic revenue sharing, and teacher payroll management.

## Tech Stack

- **Runtime:** Node.js 18+
- **Framework:** NestJS 10+
- **Database:** PostgreSQL 15+
- **ORM:** TypeORM
- **Authentication:** JWT (jsonwebtoken) + bcrypt
- **Testing:** Jest, Supertest
- **Infrastructure:** Docker Compose

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- PostgreSQL client (optional)

### Environment Setup

1. Clone the repository
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
3. Update `.env` with your database credentials:
   ```
   DATABASE_URL=postgres://postgres:password@localhost:5432/tcms
   JWT_SECRET=your-secret-key
   JWT_EXPIRES_IN=86400
   PORT=3000
   ```

### Database Setup

```bash
# Start PostgreSQL via Docker Compose
docker-compose up -d db

# Run migrations
npm run migration:run

# Seed default users (optional)
npm run seed
```

Default seeded users:
| Role | Phone | Password |
|------|-------|----------|
| ADMIN | 0100000000 | admin123 |
| RECEPTION | 0101111111 | reception123 |
| ASSISTANT | 0102222222 | assistant123 |
| TEACHER | 0103333333 | teacher123 |
| STUDENT | 0104444444 | student123 |

### Running the Application

```bash
# Development
npm run start:dev

# Production build
npm run build
npm run start:prod
```

### Running Tests

```bash
# Unit tests
npm run test

# Integration tests (requires test database)
npm run test:integration

# E2E tests (requires test database)
npm run test:e2e

# Test coverage
npm run test:cov
```

### Test Database

The test suite expects a PostgreSQL instance at:
```
postgres://postgres:test@localhost:5433/tcms_test
```

Start the test database:
```bash
docker-compose up -d test-db
```

## API Documentation

The API follows RESTful conventions with JSON request/response bodies.

### Authentication

All endpoints require a Bearer token except `/auth/login` and `/auth/verify`.

```
Authorization: Bearer <jwt_token>
```

### Role-Based Access Control

| Endpoint | ADMIN | RECEPTION | ASSISTANT | TEACHER | STUDENT |
|----------|-------|-----------|-----------|---------|---------|
| POST /users | Yes | Students only | No | No | No |
| POST /courses | Yes | No | No | No | No |
| POST /enrollments | Yes | Yes | No | No | No |
| POST /payments | Yes | Yes | No | No | No |
| POST /attendance/scan | Yes | Yes | Yes | No | No |
| POST /financial/withdrawals | Yes | No | No | No | No |
| GET /financial/teacher/:id | Yes | No | No | Own only | No |
| GET /financial/safe | Yes | No | No | No | No |

### Key Business Rules

1. **Student Activation:** New students are created with `REGISTERED` status and must be activated before enrollment.
2. **Grace Period:** Students can attend during the grace period even if unpaid. Grace deadline = enrollment date + graceDays.
3. **Revenue Split:** Payments are automatically split between teacher and center based on `centerSharePercent`.
4. **Attendance Blocking:** After grace expires with no payment, students are blocked unless an admin overrides.
5. **Withdrawal Locking:** Teacher withdrawals use pessimistic database locking to prevent race conditions.

## Project Structure

```
src/
  modules/
    auth/           - Authentication and JWT
    users/          - User management and roles
    courses/        - Course and pricing management
    enrollment/     - Student enrollment logic
    subscription/   - Monthly subscription engine
    attendance/     - Scan entry and records
    payment/        - Payment recording and splitting
    financial/      - Teacher balances and withdrawals
  common/           - Guards, decorators, filters, exceptions
  database/         - TypeORM configuration and migrations
test/
  e2e/              - End-to-end API tests
  integration/      - Module integration tests
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run build` | Compile TypeScript |
| `npm run start:dev` | Development with hot reload |
| `npm run test` | Unit tests |
| `npm run test:e2e` | E2E tests |
| `npm run test:cov` | Coverage report |
| `npm run migration:generate` | Generate TypeORM migration |
| `npm run migration:run` | Run pending migrations |
| `npm run seed` | Seed default users |

## License

[MIT]