# CampusConnect

Connect. Collaborate. Create. Grow.

CampusConnect helps college students find each other for project help, teams, mentoring and discussion. A student posts what they are stuck on, the platform ranks classmates by how well their skills fit, and an accepted offer opens a private workspace with tasks, live chat, resources and milestones. Finished work earns ratings that feed a reputation score.

| Layer | Stack |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Lucide, STOMP over WebSocket |
| Backend | Java, Spring Boot 3.5, Spring Security (Clerk session tokens), Spring Data MongoDB, Bean Validation, WebSocket |
| Database | MongoDB |
| Sign in | Clerk (email and password, email verification, password reset, session management) |
| Build | Maven (backend), npm (frontend) |

## Quick start

### 1. Prerequisites

- JDK 17 or newer (developed on JDK 25)
- Maven 3.9+ (or use the `mvnw` wrapper in `backend/`)
- Node.js 20+ and npm
- MongoDB 6+ running locally, or a MongoDB Atlas connection string

### 2. MongoDB

Local install: start the service so it listens on `mongodb://localhost:27017`. The app creates the `campusconnect` database and its indexes on first start, so there is nothing to create by hand.

Docker alternative:

```powershell
docker run -d --name campusconnect-mongo -p 27017:27017 -v campusconnect-data:/data/db mongo:7
```

Atlas: create a free cluster, add your IP to the access list, copy the connection string and set it as `MONGODB_URI` (see below).

### 3. Set up Clerk

CampusConnect does not store passwords. Clerk handles sign up, email verification codes, sign in, password reset and sessions; the API only checks Clerk's signed session tokens.

1. Create an application at <https://dashboard.clerk.com>. Enable **Email address** and **Password** (and keep email verification on, with the "email verification code" strategy).
2. Optional: under **Restrictions** limit sign ups to your college domains. The API also enforces `ALLOWED_EMAIL_DOMAINS`.
3. From **API keys** copy the publishable key and the secret key. The *Frontend API URL* shown there is your issuer, for example `https://your-name-12.clerk.accounts.dev`.
4. Optional but recommended: in **Sessions > Customize session token** add the claims below. Then the API reads the email and name straight from the token. Without it, the API asks Clerk's backend API (needs `CLERK_SECRET_KEY`) the first time it sees a user.

```json
{ "email": "{{user.primary_email_address}}", "name": "{{user.full_name}}" }
```

Frontend, in `frontend/.env`:

```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

Backend, as environment variables (PowerShell example):

```powershell
$env:CLERK_ISSUER = "https://your-name-12.clerk.accounts.dev"
$env:CLERK_JWKS_URL = "https://your-name-12.clerk.accounts.dev/.well-known/jwks.json"
$env:CLERK_SECRET_KEY = "sk_test_..."
$env:ADMIN_EMAIL = "you@your-college.edu"
```

How accounts work:

- The first time a Clerk user calls the API, a CampusConnect account is created from their Clerk email and name. An existing account with the same email is linked instead.
- A new student is sent to a short onboarding form (college, department, year, roll number) before reaching the app.
- The person whose email equals `ADMIN_EMAIL` becomes the administrator. Sign up with that email in Clerk first.
- Suspending a student in the admin area blocks the API at once, even though their Clerk session is still valid.

### 4. Run the backend

```powershell
cd backend
mvn spring-boot:run
```

The API starts on <http://localhost:8080>. On first start with an empty database it creates the skill and discussion categories and, when `SEED_DEMO_DATA=true` (the default for local development), demo data: 8 students, help requests, workspaces, discussions and teams. The demo students have no Clerk login, so they cannot be signed in as. They exist to make the app look lived in. If you sign up with one of their emails (for example `aarav@northfield.example.edu`) you take over that profile.

### 5. Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

## Configuration

All settings are environment variables with local defaults. Copy `.env.example` for the full list.

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://localhost:27017/campusconnect` | Database connection |
| `CLERK_ISSUER` | none | Clerk Frontend API URL. Tokens from any other issuer are refused |
| `CLERK_JWKS_URL` | none | Where the API fetches Clerk's public keys. Without it nobody can sign in |
| `CLERK_SECRET_KEY` | none | Lets the API read a new user's email and name when the token has no such claims |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed browser origins |
| `ALLOWED_EMAIL_DOMAINS` | empty (any) | Comma separated suffixes a college email must end with, for example `ac.in,edu` |
| `ADMIN_EMAIL` | none | The Clerk user with this email becomes the administrator |
| `SEED_DEMO_DATA` | `true` | Demo content for an empty database |
| `UPLOAD_DIR` | `./uploads` | Where uploaded files are stored |
| `PORT` | `8080` | API port |
| `VITE_CLERK_PUBLISHABLE_KEY` (frontend) | none | Clerk publishable key |
| `VITE_API_URL` (frontend) | `http://localhost:8080` | API base URL for the browser |

## What is in the app

- **Accounts**: sign up and sign in through Clerk (email verification, password reset, account settings), first sign in onboarding, student and admin roles, suspension that takes effect on the next request.
- **Profiles**: skills, technologies, interests, projects, achievements, links, availability, experience level, photo upload, completion meter, collaboration history, reputation and reviews.
- **Help requests**: create, edit, close, delete, search, filter by category, skills and status, sort, bookmark, attachments and links.
- **Recommendations**: a transparent weighted score, not random. Skills 45, interests 15, category experience 10, track record 10, experience level 10, department 5, availability 5. Skill spellings are normalised (React.js equals react). The score, matching skills and per factor points are shown on every suggestion.
- **Collaboration requests**: pending, accepted, rejected, cancelled, completed. Accepting creates a private workspace. Duplicate and self requests are blocked.
- **Workspace**: task board, live chat over WebSocket (REST fallback), resources, milestones, progress, completion, and feedback.
- **Feedback and reputation**: ratings only between members of a completed workspace that shows real activity, one review per person pair, no self reviews. Average rating, completed count and badges are recomputed from stored feedback.
- **Community**: discussions with categories, tags, links, likes and threaded comments.
- **Find teammates**: teams with roles and skills, applications, accept and reject.
- **Mentorship**: separate from collaboration. Opt in as a mentor, receive and answer requests, rate afterwards.
- **Notifications**: stored and pushed live, with an unread count.
- **Admin**: statistics, student management and suspension, category management, report review with optional content removal, moderation of help requests, discussions and teams.

## Security notes

- Passwords and verification codes never touch this system: Clerk owns them. The API verifies each session token's RS256 signature against Clerk's published keys, plus issuer and expiry. Tokens are short lived and fetched fresh per request by the frontend.
- The user is reloaded from the database on each request, so a suspended account loses access immediately. Every response uses DTOs.
- Input is validated server side; user text is stripped of markup. File uploads are limited to 5 MB, checked by extension and content signature, stored under random names and served with `nosniff`.
- WebSocket: the Clerk token is checked on connect (and again on every reconnect) and workspace membership on every chat subscription and send.
- Role checks protect admin endpoints. Users can only read and change their own workspaces, requests and notifications.

## Testing

```powershell
# Backend unit tests
cd backend
mvn test

# Frontend: unit and component tests, lint, production build
cd frontend
npm test
npm run lint
npm run build
```

End to end API check against a running backend (first sign in and onboarding, profile, search, recommendations, requests, workspaces, tasks, chat, feedback rules, community, teams, mentorship, notifications, admin and suspension):

```powershell
cd backend
./scripts/smoke-test.ps1
```

The smoke test cannot sign in through Clerk, so it uses `scripts/fake-clerk.mjs`, a test only stand-in that serves its own keys and mints tokens. Run it with a throwaway database:

```powershell
node backend/scripts/fake-clerk.mjs serve
```

In another terminal start the API pointed at it, then run the smoke test:

```powershell
$env:CLERK_JWKS_URL = "http://localhost:9099/jwks"; $env:CLERK_ISSUER = "https://fake-clerk.test"
$env:ADMIN_EMAIL = "admin@campusconnect.local"; $env:MONGODB_URI = "mongodb://localhost:27017/campusconnect_test"
cd backend; mvn spring-boot:run
```

### Postman

Import `postman/CampusConnect.postman_collection.json`. Sign in to the app, then paste a Clerk session token into the `token` collection variable (in the browser console: `await window.Clerk.session.getToken()`). Tokens last about a minute, so repeat when requests start returning 401, or add the JWT template described in the Clerk docs for longer lived tokens. Request bodies use the demo data. Several requests need ids from earlier responses: the ones that create something save their id automatically (`helpRequestId`, `requestId`, `taskId`, `teamId`, and so on); copy `otherStudentId`, `milestoneId`, `notificationId` and `reportId` from list responses by hand.

### What has been verified

Backend unit tests (18), the API smoke test (92 checks, run against a stand-in for Clerk), the frontend unit and component tests (12), lint and the production build all pass. The mentorship accept, complete and rate flow (including rating before completion and rating twice being refused) and file upload (a real PNG accepted, a script renamed to .png refused) were checked by hand against the running API; they are not part of the smoke script. The real Clerk screens (sign up, verification code, sign in, account settings) were **not** exercised, because that needs your Clerk keys; check them once you have configured Clerk. Before the Clerk change, in a browser, the dashboard, workspace tasks, live chat over WebSocket and the admin overview were exercised, and every other page was opened without console errors. There are no automated browser tests, so click through the forms you care about before relying on them.

## Production checklist

1. Use a Clerk **production** instance (live keys, your own domain) and set `CLERK_ISSUER`, `CLERK_JWKS_URL`, `CLERK_SECRET_KEY` and `VITE_CLERK_PUBLISHABLE_KEY` to its values.
2. `ALLOWED_EMAIL_DOMAINS` set to your college domains; `ADMIN_EMAIL` set to the administrator's address.
3. `SEED_DEMO_DATA=false`.
4. The old unique index `college_roll_unique` from earlier versions is replaced by `college_roll_unique_v2` automatically; drop the old one if you upgrade an existing database.
5. `CORS_ORIGINS` set to the real site, served over HTTPS.
6. MongoDB with authentication, backups, and a persistent volume for `UPLOAD_DIR`.
7. Run several API instances only after moving the WebSocket broker to a shared store.

## Project layout

```
backend/
  src/main/java/com/campusconnect/
    config  security  controller  service(+impl)  repository  model
    dto  mapper  exception  enums  util
  scripts/smoke-test.ps1
frontend/
  src/
    components/{common,layout,forms,profile,collaboration}
    pages/{auth,dashboard,profile,requests,collaboration,community,teams,mentorship,notifications,settings,admin}
    services  context  hooks  routes  utils
postman/CampusConnect.postman_collection.json
```
