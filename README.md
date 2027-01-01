# Route Mate

Campus ride-sharing: students find people travelling the same way, share a ride and split the fare.

| Live app | API docs | Demo video |
|---|---|---|
| https://route-mate-sigma.vercel.app | https://routemate-xmrf.onrender.com/docs | [Watch the demo](https://drive.google.com/file/d/1j5rJYCKcEHGujYy_Sq4gNLhdC7q54IxL/view?usp=drivesdk) |

The free backend sleeps when idle, so the first request can take about a minute.

## The problem
Students arrange off-campus rides through scattered WhatsApp posts. Matches get missed, people cancel late, costs are split by hand and it is hard to know who you are travelling with.

### Why Route Mate over WhatsApp
- **Route-order matching:** finds rides passing within 2 km of both your places, instead of scrolling through chat history.
- **Automatic fares:** recalculated as riders join or leave.
- **Accountability:** email-verified sign-up, confirmation deadlines, reports and admin moderation.
- **Works with partial adoption:** share a ride link in an existing WhatsApp group; classmates sign up and join from it.

### Notifications and users who don't respond
Email is used only for sign-up and password-reset codes. There are no ride notifications. Riders confirm within 24 hours of departure, and unconfirmed seats are released 3 hours before (applied on the next request to the app).

## User journey
Sign up or sign in → Search or post a ride → Join → Confirm → Cancel if needed → Fare updates

## Features for students

### Account and sign-in
- Sign-up with a 6-digit code sent to an email on an allowed domain (`ALLOWED_EMAIL_DOMAIN`, comma-separated). Built for `@av.students.amrita.edu`, and other college domains can be added in that setting. `@gmail.com` is temporarily enabled so judges can test registration; remove it in production to limit spam accounts.
- Registration asks for name, college, year, section, roll number, gender (required) and password.
- Sign in with student ID or college email, show or hide password, and Remember me.
- Forgot password using an email code.
- Hosts must add a driver name and number, visible only to riders who joined that ride.
- Sign out with a confirmation popup.

### Finding a ride
- Pickup and destination search with a Find button, choose on map, current location, recent places and a swap button.
- Map preview of both places.
- Date picker and filters: departure time, budget, number of seats and female-only rides.
- Route matching: both your places must be within 2 km of the driver's route, in travel order.
- Badges: Perfect Match, Same Destination and Near Your Route.
- Ride cards show vehicle, host, fare, seats left, booked riders by gender, Open or Full, Almost Full and Ride Together.

### Posting a ride
- Pickup, destination, date, time, seats and vehicle (Car, Auto, Bus or Other).
- Optional female-only ride.
- Fare preview before publishing.

### Fare splitting
- **Equal split:** total cost divided by the number of riders, rounded up to the paisa.
- **Threshold pricing:** if riders are more than the threshold, each pays a fixed price; otherwise a total amount is split equally.
- Example (threshold 4, price ₹50, total ₹200): 1 rider ₹200, 2 ₹100, 3 ₹66.67, 4 ₹50, 5 or more ₹50.
- The backend calculates the fare, and it updates when people join or leave.

### Joining and travelling
- Ride details with riders, pickup points and estimated pickup times.
- Confirm your seat within 24 hours of departure; unconfirmed seats are released 3 hours before.
- Cancel a seat; if the host leaves, another rider becomes host.
- My Rides shows booked, completed and cancelled rides.
- Share a ride link.

### Safety
- Report a ride with a reason and optional details. One report per student per ride.
- Reports never cancel a ride automatically.

## Features for admins
- Separate dashboard with statistics: students, active rides, completed rides, open reports and suspended users.
- Student table with search, report count, highlighting, horizontal scroll and pagination.
- Suspend and unsuspend students. A suspended student sees an "Account Suspended" message.
- Delete a student: personal details are removed, anonymous history is kept and the email can register again.
- Create, view, activate and deactivate admins. The last active admin cannot be deactivated.
- View and cancel rides; view passengers.
- Review reports and mark them Pending, Under Review or Resolved.
- Activity log of admin actions.

## Messy cases handled
| Case | Handling |
|---|---|
| Two people take the last seat | The trip row is locked while booking |
| Duplicate booking or report | Checked in code and by unique constraints |
| Spam rides | Limit of 5 upcoming rides per user, input and date checks |
| Rider does not respond | Seat released after the confirmation deadline, on the next request |
| Abusive user | Report, review, suspend; actions are logged |
| Student calls admin APIs | Refused by the backend |

## Technology
| Part | What we used |
|---|---|
| Frontend | React, Vite, Tailwind CSS (with forms and container-queries plugins), Leaflet |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Psycopg, Uvicorn, python-dotenv |
| Security | PyJWT sign-in tokens, bcrypt password hashing |
| Database | PostgreSQL |
| Testing | FastAPI TestClient with HTTPX |

## Services and tools
| Tool | Used for |
|---|---|
| [GitHub](https://github.com) | Source code |
| [Vercel](https://vercel.com) | Frontend hosting |
| [Render](https://render.com) | Backend hosting |
| [Neon](https://neon.com) | PostgreSQL database |
| [Brevo](https://www.brevo.com) | Email codes |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Map data and tiles |
| [Nominatim](https://nominatim.org) | Place search and place names |
| [OSRM](https://project-osrm.org) | Road routes and travel times |
| [Google Stitch](https://stitch.withgoogle.com) | Screen designs |
| [Google Fonts](https://fonts.google.com) | Fonts and icons |

Map data © OpenStreetMap contributors. The map services are free shared servers with usage limits and no uptime guarantee.

## Architecture
```
Browser -> React app (Vercel) -> FastAPI (Render) -> PostgreSQL (Neon)
                                     |-> Brevo, Nominatim, OSRM
Browser -> OpenStreetMap map tiles
```
Database tables: users, profiles, colleges, genders, otps, trips, trip_extras, women_only, routes, bookings, confirmations, pickups, reports, report_details, audit_log.

| API group | Purpose |
|---|---|
| /auth and /me | Sign-in, sign-up, password reset, current user |
| /trips | Post, list, join, cancel, confirm, report, my rides |
| /maps | Place search, routes, matching, pickups |
| /admin | Dashboard, students, admins, rides, reports |

## Run locally
Needs Python 3.11+, a current Node.js LTS and PostgreSQL.
```
cd backend
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python seed.py
uvicorn app.main:app --reload
```
Backend `.env`: DATABASE_URL, FRONTEND_URL, JWT_SECRET, DEMO_PASSWORD, ADMIN_PASSWORD, BREVO_API_KEY, MAIL_FROM, ALLOWED_EMAIL_DOMAIN.
```
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev
```

## Tests
Tests erase their database, so use a separate one whose name ends in `test`.
```
cd backend
pip install -r requirements-dev.txt
TEST_DATABASE_URL="<test database url>" python -m tests.test_app
```
They cover the last-seat clash, duplicates, confirmation, cancellation, fares, female-only rules, reports, suspension, deletion and admin permissions.

## Demo accounts
> **Note for judges:** use the demo accounts below, or register with a `@gmail.com` address (temporarily allowed for evaluation; production would allow campus domains only).

student1@demo.test, student2@demo.test and admin@demo.test. All demo data is made up.

| Account | Password |
|---|---|
| student1@demo.test, student2@demo.test | Likith@123 |
| admin@demo.test | Medha@123 |

## Limitations
- Sign-up accepts college and Gmail addresses, so not every user is a verified student. Only college-email hosts show Campus Verified.
- Intended for licensed cabs, not private cars for hire.
- The email code proves inbox access only. Name, college, roll number and gender are self-declared.
- Female-only rides are therefore not verified.
- No payments, push notifications or announcements.
- Estimated pickup times ignore traffic.
- A student leaving partway pays the same share as others.


## Team
| Name | Role |
|---|---|
| Ganti Medha | Backend |
| Rayapati Likith | Frontend |
| Aleti Manvika | Testing |
| Margani Ritesh | Documentation |

All four members contributed to Route Mate. The commits were pushed by Ganti Medha (Backend), so the Git history does not show each member's work separately.

## AI tool disclosure
| Tool | Used for |
|---|---|
| Claude | Planning, code, tests, debugging and documentation |
| Google Stitch | Screen designs |
