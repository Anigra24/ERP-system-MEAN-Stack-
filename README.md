# ERP System (Angular 19 + Node/Express + MongoDB)

Internal ERP web application for managing users, departments, projects, finances, and audit activity with role-based access (`Admin`, `Manager`, `User`).

## Stack

- **Frontend:** Angular 19 (standalone components, lazy-loaded routes, Reactive Forms, functional guards & HTTP interceptor)
- **Backend:** Node.js 20, Express 5, Mongoose, JWT, bcryptjs, helmet, cors, morgan, express-rate-limit
- **Database:** MongoDB

## Folder Layout

```text
Angular Assessment ERP system/
├── backend/
│   ├── scripts/
│   │   ├── seedAdmin.js          # Creates initial Admin from .env
│   │   └── seedDemoData.js       # Seeds sample departments, users, projects, transactions, logs
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── utils/activityLogger.js
│   │   └── app.js
│   ├── tests/erp.integration.test.js
│   ├── .env.example
│   └── server.js
├── frontend/
│   └── src/app/
│       ├── core/                 # api config, guards, interceptor, services
│       ├── layout/main-layout/
│       └── pages/                # login, dashboard, users, departments, projects, finance, activity, profile, change-password
├── PROJECT_GUIDE.txt
└── README.md
```

## Setup

### Requirements
- Node.js 20+
- MongoDB running locally on port `27017` (or a MongoDB Atlas URI)

### 1. Environment Variables
Copy `backend/.env.example` to `backend/.env` and fill in your values:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/erp_system
JWT_SECRET=change_this_to_a_long_random_secret
CORS_ORIGIN=http://localhost:4200

ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change_this_password

MAX_ACTIVE_PROJECTS_PER_DEPARTMENT=10
MAX_ACTIVE_PROJECTS_PER_EMPLOYEE=3
MAX_DEPARTMENT_DEADLINES_PER_WEEK=5
```

### 2. Install Dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Seed Database

Create the initial Admin account (skips automatically if an Admin already exists):

```bash
cd backend
npm run seed:admin
```

Optionally seed sample departments, managers, employees, projects, and financial records:

```bash
npm run seed:demo
```

### 4. Run Locally

Start the API server (`http://localhost:5000`):

```bash
cd backend
npm start
```

Start the Angular dev server (`http://localhost:4200`):

```bash
cd frontend
npm start
```

Build frontend for production:

```bash
cd frontend
npm run build
```

## Role Permissions

| Feature | Admin | Manager | User |
|---|---|---|---|
| Login / Logout | Yes | Yes | Yes |
| Dashboard | System-wide | Department only | Personal |
| Users | Full CRUD | No | No |
| Departments | Full CRUD | No | No |
| Projects | All departments | Own department only | Assigned projects (read + progress) |
| Finance & Reports | Full CRUD + Reports | No | No |
| Activity Logs | View & filter | No | No |
| Own Profile & Password | Yes | Yes | Yes |

## API Endpoints

Base URL: `http://localhost:5000/api`

- `GET /health` - Server & DB status
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/change-password`, `POST /auth/users`
- `GET /users`, `GET /users/:id`, `PUT /users/:id`, `DELETE /users/:id`
- `GET /departments`, `POST /departments`, `PUT /departments/:id`, `DELETE /departments/:id`
- `GET /projects/options`, `GET /projects`, `POST /projects`, `GET /projects/:id`, `PUT /projects/:id`, `PATCH /projects/:id/progress`, `DELETE /projects/:id`
- `GET /finance`, `POST /finance`, `PUT /finance/:id`, `DELETE /finance/:id`, `GET /finance/report`
- `GET /dashboard`
- `GET /activity`

## Key Business Rules (Enforced Server-Side)

- Inactive accounts cannot log in or use existing tokens.
- Admins cannot remove their own Admin role or deactivate themselves; users assigned to active projects cannot be deactivated.
- Department names are unique (case-insensitive); departments with active projects or active users cannot be deactivated/deleted.
- Managers can only create, edit, and assign employees within their own department.
- Employees must belong to the project's department and cannot exceed `MAX_ACTIVE_PROJECTS_PER_EMPLOYEE` active projects.
- Active projects with assigned employees cannot be deleted; regular Users can only update `progress` (0-100) on projects assigned to them.
- Financial transactions older than 30 days are locked against edits and deletion (`403 Forbidden`).
- Passwords and JWTs are never returned in responses or saved to `ActivityLog`.

## Tests

Runs an end-to-end API and business-rule suite against MongoDB and cleans up its temporary test records afterward:

```bash
cd backend
npm test
```
