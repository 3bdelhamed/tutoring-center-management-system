# Complete Postman Collection for TCMS API

## How to Use This Collection

### 1. Import the Collection
1. Open Postman
2. Click **Import** button
3. Select **Raw** tab
4. Paste the JSON above
5. Click **Continue** then **Import**

### 2. Set Base URL
The collection uses `http://localhost:3000` by default. To change it:
- Click on collection name → **Variables** tab
- Update `base_url` value

### 3. Run Order
Execute the folders in this order:
```
0. Setup & Utilities (optional - clears variables)
1. Health Check
2. Authentication (login as admin)
3. Users Management (create all user types)
4. Login All Roles (get tokens for all users)
5. Courses Management
6. Enrollments
7. Payments
8. Attendance
9. Financial Operations
10. Enrollment Cancellation
11. Security Tests
12. Validation & Error Cases
13. Full Business Flow (automated chain)
14. Data Verification
```

### 4. Run via Newman (CLI)
```bash
# Install newman
npm install -g newman

# Run entire collection
newman run tcms-collection.json

# Run with environment override
newman run tcms-collection.json -e environment.json

# Run specific folder
newman run tcms-collection.json --folder "2. Authentication"

# Generate HTML report
newman run tcms-collection.json -r html
```

### 5. Key Features

| Feature | Description |
|---------|-------------|
| **Auto Token Storage** | Tokens saved to collection variables automatically |
| **Auto Login** | Some requests auto-login in pre-request scripts |
| **RBAC Testing** | Every endpoint tested with allowed/disallowed roles |
| **Error Cases** | 400, 401, 403, 404, 409, 422 scenarios covered |
| **Data Validation** | Response structure and business logic verified |
| **Full Flow Test** | Single request that chains entire business process |
| **Console Logging** | Detailed output for debugging |
| **Performance Warning** | Logs warning if response > 2s |

### 6. Collection Variables Used

| Variable | Purpose |
|----------|---------|
| `base_url` | API base URL |
| `*_token` | JWT tokens for each role |
| `*_id` | Created entity IDs |
| `course_id`, `pricing_id`, `enrollment_id` | Business entity IDs |
| `current_month`, `current_year` | Date filters |
| `today_date` | For daily reports |