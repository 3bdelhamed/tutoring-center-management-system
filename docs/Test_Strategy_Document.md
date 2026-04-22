# 3. Test Strategy Document

## Scope

**In Scope:**
- REST API functional testing for all endpoints
- Business rule validation (subscription engine, revenue sharing, access control)
- Authentication and authorization matrix testing
- Database transaction integrity for financial operations
- End-to-end critical business flow validation

**Out of Scope:**
- Frontend UI testing
- Mobile application testing
- Third-party payment gateway integration
- Load/performance testing beyond basic thresholds
- Disaster recovery and backup validation

## Test Levels

| Level | Focus | Tools |
|-------|-------|-------|
| **Unit** | Individual service methods, controller responses, DTO validation, utility functions | Jest, ts-jest |
| **Integration** | Database interaction, orchestrator business logic, repository queries, transaction behavior | Jest, TypeORM, PostgreSQL |
| **E2E** | Full HTTP request/response cycles, RBAC enforcement, authentication flows, cross-module interactions | Jest, Supertest, NestJS TestModule |

## Test Types

| Type | Description |
|------|-------------|
| **Functional** | Validate feature behavior against PRD requirements |
| **API** | Validate request/response schemas, status codes, headers |
| **Security** | RBAC enforcement, JWT validation, forbidden access attempts |
| **Regression** | Re-run critical path tests after code changes |
| **Data Integrity** | Validate financial calculations, constraint enforcement, transaction rollback |
| **Error Handling** | Validate 400, 401, 403, 404, 409, 422 responses |
| **Exploratory** | Ad-hoc testing of edge cases and unexpected input combinations |

## Tools Used

| Tool | Purpose |
|------|---------|
| Jest | Test runner and assertion library |
| Supertest | HTTP assertion library for E2E tests |
| TypeORM | ORM for database operations and migrations |
| PostgreSQL | Primary database for dev/test environments |
| Postman | Manual API testing and collection sharing |
| Newman | CLI execution of Postman collections |
| Docker Compose | Local infrastructure orchestration |
| bcrypt | Password hashing verification |

## Test Approach

1. **Shift-Left Testing:** Unit tests accompany every new service method
2. **Critical Path First:** Integration and E2E tests prioritize payment, attendance, and withdrawal flows
3. **RBAC Matrix:** Every endpoint tested with every role combination (allowed/denied)
4. **State Transition Testing:** Subscription status engine tested through all state combinations
5. **Boundary Value Analysis:** Payment amounts at exact required amount, zero, negative, and overpayment
6. **Concurrency Simulation:** Financial withdrawal tests simulate concurrent access with locking validation

## Entry Criteria

- Code is committed and builds successfully (`npm run build`)
- Database migrations are up to date
- Test database is accessible and seeded
- Postman collection is imported and environment variables configured
- Docker Compose services (app, db, test-db) are healthy

## Exit Criteria

- 100% of critical path test cases pass (payment, attendance, withdrawal)
- Zero critical or high severity bugs open
- All RBAC matrix cells verified
- Code coverage for orchestrators >= 90%
- All integration tests pass against PostgreSQL (not mocked)

## Risks

| Risk | Mitigation |
|------|------------|
| Race conditions in concurrent payments | Pessimistic locking validation in integration tests |
| Timezone bugs in attendance date calculation | Explicit UTC vs local time test cases |
| Database constraint violations exposed as 500 errors | Negative path testing for duplicate subscriptions |
| Role bypass via guard ordering | E2E security suite with token manipulation |
| Financial calculation precision loss | Decimal type validation and rounding tests |

---
