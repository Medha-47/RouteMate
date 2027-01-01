# Route Mate

Campus ride-sharing for trips to airports and railway stations: find people travelling at the same time, share a cab and split the fare.

| Live app | API docs | Demo video |
|---|---|---|
| https://route-mate-sigma.vercel.app | https://routemate-xmrf.onrender.com/docs | `<add link>` |

> The free backend sleeps when idle. The first request can take about a minute.

## The problem
Students arrange off-campus rides through scattered WhatsApp posts. Matches get missed, people cancel late, costs are split by hand and it is hard to know who you are travelling with.

## Workflow
`Sign in → Post or find a trip → Join → Confirm → Cancel if needed → Shares update`

## Features
- Student sign-up with a one-time code sent to an `@av.students.amrita.edu` address, then password login
- Pre-created demo accounts for judges
- Post trips; filter by destination and date
- Seat booking that cannot overfill a cab
- Cancellation with automatic re-splitting
- Riders who joined early confirm within 24 hours of departure; unconfirmed seats are released 3 hours before
- Report trips; admin can cancel trips and block or unblock users, with an audit log

## Architecture
```mermaid
flowchart LR
    U[Browser] --> F[React + Vite on Vercel]
    F -->|REST + JWT| B[FastAPI on Render]
    B --> D[(PostgreSQL on Neon)]
```
Tables: `users`, `trips`, `bookings`, `confirmations`, `reports`, `audit_log`, `profiles`, `otps`

## Messy cases
| Case | Handling |
|---|---|
| Two users take the last seat | Trip row locked with `SELECT ... FOR UPDATE` |
| Duplicate booking or report | Checked in code, backed by unique constraints |
| Spam | Limit of 5 upcoming trips per user, date and value checks, reporting |
| Unresponsive rider | Seat released after the confirmation deadline (applied on the next request) |
| Abuse | Admin cancels or blocks; the action is logged |

## Run locally
Needs Python 3.11+, a current Node.js LTS and a PostgreSQL database.

Backend:
```bash
cd backend
python -m venv .venv
source .venv/Scripts/activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then fill in the variables below
python seed.py
uvicorn app.main:app --reload
```
`.env` needs `DATABASE_URL`, `FRONTEND_URL`, `JWT_SECRET`, `DEMO_PASSWORD` and `ADMIN_PASSWORD`. Sign-up also needs `BREVO_API_KEY`, `MAIL_FROM` and `ALLOWED_EMAIL_DOMAIN`.

Frontend:
```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev
```

## Tests
Tests erase their database, so create a separate one whose name ends in `test`.
```bash
cd backend
pip install -r requirements-dev.txt
TEST_DATABASE_URL="<test database url>" python -m tests.test_app
```
They cover login, the last-seat clash, duplicate booking, confirmation release, cancellation, past dates and admin permissions.

## Demo accounts
`student1@demo.test`, `student2@demo.test` and `admin@demo.test`. Passwords are provided with the submission. All data is made up.

## Limitations and future work
- The code proves access to a college inbox. Name, year, section and roll number are self-declared.
- No password reset yet.
- No payments or ride notifications.
- Intended for sharing licensed cabs, not private cars for hire.
- Free hosting is not sized for heavy load.

## Team
| Name | Role |
|---|---|
| Ganti Medha | Backend |
| Rayapati Likith | Frontend |
| Aleti Manvika | Testing |
| Margani Ritesh | Documentation |

## Tools and services used
| Tool | Used for |
|---|---|
| [Google Stitch](https://stitch.withgoogle.com) | Screen designs |
| [GitHub](https://github.com) | Source code and team collaboration |
| [Vercel](https://vercel.com) | Frontend hosting |
| [Render](https://render.com) | Backend hosting |
| [Neon](https://neon.com) | PostgreSQL database |
| [Brevo](https://www.brevo.com) | Sending sign-up codes by email |
| [Google Fonts](https://fonts.google.com) | Fonts and icons |
| [Photon](https://photon.komoot.io) | Location suggestions while typing |
| [Nominatim](https://nominatim.org) | Place names for map pins and current location |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Map data and tiles |
| [OSRM](https://project-osrm.org) | Road routes for ride matching |

These map services are free shared servers with usage limits and no uptime guarantee. Female-only rides rely on self-declared gender, which is not verified.

## AI tool disclosure
| Tool | Used for |
|---|---|
| Claude | Planning, code, tests, debugging and this README |
| Google Stitch | Screen designs |

## Open-source credits
React, Vite, Tailwind CSS, FastAPI, Pydantic, SQLAlchemy, Psycopg, Uvicorn, PyJWT, bcrypt, python-dotenv, HTTPX, Leaflet. Email codes are sent through the Brevo API.
