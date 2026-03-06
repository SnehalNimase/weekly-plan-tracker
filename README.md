# 📅 Weekly Plan Tracker

A full-stack team planning application that helps engineering teams manage their weekly work cycles — from backlog grooming to task assignment, progress tracking, and historical reporting.

[![Frontend CI](https://github.com/SnehalNimase/weekly-plan-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/SnehalNimase/weekly-plan-tracker/actions)
[![Deploy](https://github.com/SnehalNimase/weekly-plan-tracker/actions/workflows/deploy.yml/badge.svg)](https://github.com/SnehalNimase/weekly-plan-tracker/actions)

---

## 🏆 About

Built as part of the **Thinkschool in Thinkbridge** —
a 4-day full-stack challenge to recreate a browser-based Weekly Planner
using **.NET 9 + Angular 21 + Azure** with daily commits, 100% test
coverage, and a live deployed application.

---

## 🌐 Live Demo

| Service          | URL                                                  |
| ---------------- | ---------------------------------------------------- |
| **Frontend**     | https://weekly-planner-frontend.azurestaticapps.net  |
| **Backend API**  | https://weekly-planner-api.azurewebsites.net         |
| **Swagger Docs** | https://weekly-planner-api.azurewebsites.net/swagger |

---

## ✨ Features

### For Team Members

- 📋 **Plan My Work** — Browse the backlog, pick tasks, and commit planned hours per item
- ✅ **Mark Plan Ready** — Signal to the Team Lead that planning is complete
- 📈 **Update Progress** — Track completion % of assigned tasks during execution

### For Team Lead

- 🚀 **Start a New Week** — Set the planning date, select team members, split hour budgets by category
- 🔍 **Review & Freeze the Plan** — Inspect all member plans and freeze the cycle to lock assignments
- 📊 **Dashboard** — Real-time team progress overview during the execution week
- 📂 **Past Cycles** — Browse completed week history

### Shared

- 🗂️ **Manage Backlog** — Add, edit, archive backlog items across 3 categories (Client Focused, Tech Debt, R&D)
- 👥 **Team Management** — Add/deactivate team members, assign Team Lead role

---

## 🏗️ Architecture

```
weekly-plan-tracker/
├── backend/
│   ├── WeeklyPlanner.Core/          # Domain models, interfaces, DTOs
│   ├── WeeklyPlanner.Infrastructure/ # EF Core DbContext, repository implementations
│   ├── WeeklyPlanner.API/           # ASP.NET Core Web API controllers
│   └── WeeklyPlanner.Tests/         # Unit tests
└── frontend/
    └── weekly-planner-frontend/     # Angular 21 SPA
        └── src/app/
            ├── core/                # Services, models
            ├── features/            # Page components
            │   ├── home/
            │   ├── setup/
            │   ├── team/
            │   ├── backlog/
            │   ├── planning/
            │   ├── cycle/
            │   ├── progress/
            │   ├── dashboard/
            │   └── past-cycles/
            ├── layout/              # Navbar
            └── shared/              # Reusable components, models
```

### Design Patterns

- **Clean Architecture** — Core → Infrastructure → API dependency direction
- **Repository Pattern** — All data access behind interfaces
- **Angular Signals** — Reactive UI state with `signal()` and `computed()`
- **Standalone Components** — No NgModules throughout

---

## 🛠️ Tech Stack

| Layer        | Technology                               |
| ------------ | ---------------------------------------- |
| Frontend     | Angular 21, Angular Material, TypeScript |
| Backend      | ASP.NET Core 9 Web API, C#               |
| ORM          | Entity Framework Core 9                  |
| Database     | Azure SQL Server                         |
| Hosting (FE) | Azure Static Web Apps                    |
| Hosting (BE) | Azure App Service                        |
| CI/CD        | GitHub Actions                           |
| API Docs     | Swagger / OpenAPI                        |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js 24+](https://nodejs.org/)
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Angular CLI](https://angular.io/cli) — `npm install -g @angular/cli`
- Access to an Azure SQL database (or local SQL Server)

---

### Backend Setup

```bash
cd backend/WeeklyPlanner.API
```

1. **Set the connection string** — create `appsettings.Development.json` (never commit passwords):

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=YOUR_SERVER;Database=weekly-planner-db;User ID=YOUR_USER;Password=YOUR_PASSWORD;Encrypt=True;"
  }
}
```

2. **Apply migrations** (first time only):

```bash
cd ../WeeklyPlanner.Infrastructure
dotnet ef migrations add InitialCreate --startup-project ../WeeklyPlanner.API
dotnet ef database update --startup-project ../WeeklyPlanner.API
```

3. **Run the API:**

```bash
cd ../WeeklyPlanner.API
dotnet run
```

API available at: `http://localhost:5020`
Swagger UI: `http://localhost:5020/swagger`

---

### Frontend Setup

```bash
cd frontend/weekly-planner-frontend
npm install
ng serve
```

App available at: `http://localhost:4200`

> The Angular dev server proxies `/api/*` to `http://localhost:5020` automatically.

---

## 📡 API Endpoints

| Method | Endpoint                                   | Description                         |
| ------ | ------------------------------------------ | ----------------------------------- |
| `POST` | `/api/team-members`                        | Add a team member                   |
| `GET`  | `/api/team-members`                        | List all members                    |
| `PUT`  | `/api/team-members/{id}/deactivate`        | Deactivate a member                 |
| `GET`  | `/api/backlog`                             | Get backlog items (supports filter) |
| `POST` | `/api/backlog`                             | Create a backlog item               |
| `PUT`  | `/api/backlog/{id}`                        | Update a backlog item               |
| `PUT`  | `/api/backlog/{id}/archive`                | Archive a backlog item              |
| `POST` | `/api/cycles/start`                        | Start a new planning cycle          |
| `PUT`  | `/api/cycles/{id}/setup`                   | Configure members & hour budgets    |
| `PUT`  | `/api/cycles/{id}/open`                    | Open planning for team              |
| `PUT`  | `/api/cycles/{id}/freeze`                  | Freeze the plan                     |
| `GET`  | `/api/cycles/active`                       | Get the current active cycle        |
| `GET`  | `/api/cycles/history`                      | Get past completed cycles           |
| `GET`  | `/api/cycles/{id}/progress`                | Full team progress for a cycle      |
| `POST` | `/api/assignments`                         | Claim a backlog item (add to plan)  |
| `GET`  | `/api/cycles/{id}/members/{memberId}/plan` | Get a member's plan status          |
| `PUT`  | `/api/member-plans/ready`                  | Mark member's plan as ready         |
| `PUT`  | `/api/progress/{assignmentId}`             | Update task completion %            |

---

## 📋 Planning Cycle Workflow

```
Setup → Planning → Frozen → Completed
         ↓ (cancel)
       Cancelled
```

| State         | Who Acts    | What Happens                                      |
| ------------- | ----------- | ------------------------------------------------- |
| **Setup**     | Team Lead   | Configures members, dates, and hour budgets       |
| **Planning**  | All Members | Pick backlog items, commit hours, mark plan ready |
| **Frozen**    | All Members | Update progress % on assigned tasks               |
| **Completed** | Team Lead   | Cycle closed, data archived to history            |

---

## 🔐 Security Notes

> **Credentials must NEVER be committed to source control.**

- Database connection strings are stored as **Azure App Service environment variables** (Configuration → Connection Strings)
- `appsettings.json` has an empty `DefaultConnection` — set the real value in the Azure portal
- The backend returns **JSON error responses** in all environments — stack traces are only visible in Development mode

---

## ☁️ Deployment

### Backend — Azure App Service

1. Push to `main` branch — GitHub Actions (`deploy.yml`) builds and deploys automatically
2. Set `DefaultConnection` in Azure Portal → App Service → Configuration → Connection Strings

### Frontend — Azure Static Web Apps

1. Push to `main` branch — GitHub Actions deploys automatically
2. `staticwebapp.config.json` handles:
   - SPA routing fallback (`/* → /index.html`)
   - `/api/*` proxied to the Azure backend

---

## 🧪 Running Tests

```bash
# Backend unit tests
cd backend
dotnet test

# Frontend (if configured)
cd frontend/weekly-planner-frontend
ng test
```

---

## 📁 Key Files

| File                                                                  | Purpose                                |
| --------------------------------------------------------------------- | -------------------------------------- |
| `backend/WeeklyPlanner.API/Program.cs`                                | App bootstrap, DI, middleware pipeline |
| `backend/WeeklyPlanner.Infrastructure/Data/WeeklyPlannerDbContext.cs` | EF Core context & table mappings       |
| `frontend/src/app/app.routes.ts`                                      | Angular route definitions              |
| `frontend/src/app/core/services/`                                     | All HTTP service classes               |
| `frontend/public/staticwebapp.config.json`                            | Azure SPA routing & API proxy config   |
| `.github/workflows/deploy.yml`                                        | CI/CD pipeline                         |

---

## 👤 Author

**Snehal Nimase**

- GitHub: [@SnehalNimase](https://github.com/SnehalNimase/weekly-plan-tracker)

---

## 📄 License

This project is for internal team use. All rights reserved.
