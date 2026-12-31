# Route Mate

Campus ride-sharing for trips to railway stations and airports: find students travelling at the same time, share a ride and split the cost.

| Live app | Demo video (3–5 min) | API docs |
|---|---|---|
| `<add link>` | `<add link>` | `<backend-url>/docs` |

> **Status:** Initial commit. The features, architecture and run steps below describe the planned build and will be verified as code is added.
>
> The free backend sleeps when idle. The first request can take about a minute.

## The problem

Students arrange off-campus rides through scattered WhatsApp posts. This leads to:

- last-minute cancellations that leave others stranded
- manual, disputed cost splitting
- little assurance about who they are travelling with

## Who it is for

Students and staff travelling from campus to common destinations.

## Core workflow

`Sign in → Post or find a trip → Join → Cancel if needed → Shares update automatically`

## Features

Tick each box only when it works on the live link.

- [ ] College-domain Google sign-in
- [ ] Post, list and match trips by destination and time
- [ ] Seat booking that cannot overfill a car
- [ ] Cancellation with automatic cost re-split
- [ ] Release of unconfirmed seats after a deadline
- [ ] Report, block and admin override with audit log

## Architecture

```mermaid
flowchart LR
    U[Browser] --> F[React + Vite<br/>Vercel]
    F -->|REST + JWT| B[FastAPI<br/>Render]
    F --> G[Google Sign-In]
    B -->|verify token| G
    B --> D[(PostgreSQL<br/>Neon)]
```

**Data model:** `users`, `trips`, `bookings`, `audit_log`

## Handling messy cases

| Case | Approach |
|---|---|
| Two users take the last seat | Trip row locked with `SELECT ... FOR UPDATE` |
| Duplicate booking | Database unique constraint |
| Fake or spam trips | Rate limits, date validation, reporting |
| Non-responsive rider | Seat released after confirmation deadline |
| Abuse or dispute | Admin cancels or blocks; action is logged |

## Tech stack

React, Vite, FastAPI, SQLAlchemy, PostgreSQL, pytest. Hosting: Vercel, Render, Neon.

## Run locally

**Requirements:** Python 3.11+, Node.js 22+, a PostgreSQL database, a Google OAuth client ID.

```bash
git clone <repo-url>
cd route-mate
```

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # fill in the values below
alembic upgrade head
python seed.py                 # sample data and demo accounts
uvicorn app.main:app --reload
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs login tokens |
| `GOOGLE_CLIENT_ID` | Verifies Google sign-in |
| `ALLOWED_EMAIL_DOMAIN` | College email domain |
| `FRONTEND_URL` | Allowed CORS origin |

**Frontend** (new terminal)

```bash
cd frontend
npm install
cp .env.example .env           # VITE_API_URL, VITE_GOOGLE_CLIENT_ID
npm run dev
```

**Tests**

```bash
cd backend
pytest
```

## Demo accounts

These use sample data only.

| Role | Email | Password |
|---|---|---|
| Student 1 | `<add>` | `<add>` |
| Student 2 | `<add>` | `<add>` |
| Admin | `<add>` | `<add>` |

## Data and privacy

The demo uses made-up data. No real student information is included, and no real money is handled.

## Limitations and roadmap

- Free hosting is slow to wake and not sized for heavy load.
- Payments are not included.
- Private-car pooling for money has legal restrictions in India, so the focus is sharing licensed cabs.
- Later: payment gateway, notifications, more campuses.

## Team

| Name | Role |
|---|---|
| Ganti Medha | Backend |
| Rayapati Likith | Frontend |
| Aleti Manvika | Testing |
| Margani Ritesh | Documentation |

## AI tool disclosure

| Tool | Used for |
|---|---|
| `<add each other tool used>` | `<purpose>` |

## Open-source credits

[React](https://react.dev), [Vite](https://vite.dev), [FastAPI](https://fastapi.tiangolo.com), [SQLAlchemy](https://www.sqlalchemy.org), [Alembic](https://alembic.sqlalchemy.org), [Uvicorn](https://www.uvicorn.org), [pytest](https://pytest.org). Add any other library or template you use.
