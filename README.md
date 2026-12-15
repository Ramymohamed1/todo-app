# Todo App

A full-stack todo app: Express 5 and MongoDB on the API side, React 18 and Vite on the client, in one repo with one command to run both. I built it to have a project that is actually deployed and actually used, not another API sketch.

![Dashboard](docs/screenshots/dashboard.png)

## What it does

- Accounts: register and sign in. Short lived JWT access token plus a rotating refresh token, passwords hashed with bcrypt.
- Projects: group todos under a project and see open and total counts for each one.
- Todos: title, notes, due date, priority, tags, and a status of to do, in progress or done.
- Filtering: status tabs, priority, project, tag, and free text search across titles and notes.
- Sorting: due date (undated last), priority, newest, or title. Completed todos always sink to the bottom.
- Dashboard: open, due today, overdue and completed counts, plus completion rate and what was finished in the last seven days.
- Optimistic toggling: the checkbox flips immediately, and the row rolls back with a message if the request fails.
- Responsive layout: the sidebar becomes a drawer and the cards stack on a phone.

## Stack

| Layer | Choice |
| --- | --- |
| API | Node 20+, Express 5, TypeScript |
| Database | MongoDB 7 with Mongoose |
| Auth | JWT access and refresh tokens, bcrypt |
| Validation | Zod schemas in `apps/api/src/validators` |
| Client | React 18, Vite, TypeScript, React Router |
| Styling | One hand written CSS file, no UI framework |
| Tests | Vitest, Supertest, mongodb-memory-server |

## Run it locally

Requirements: Node 20 or newer, Docker (for MongoDB), and npm.

```bash
git clone https://github.com/Ramymohamed1/todo-app.git
cd todo-app
npm install
docker compose up -d          # MongoDB on localhost:27017
cp apps/api/.env.example apps/api/.env
npm run seed                  # demo user, 3 projects, 14 todos
npm run dev                   # API on :4000 and web on :5173
```

Open http://localhost:5173 and sign in with `demo@todoapp.dev` / `demo12345`, or register a new account.

The API runs at http://localhost:4000, health check at http://localhost:4000/health.

### Root scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs the API and the Vite dev server together |
| `npm run build` | Compiles the API and builds the client |
| `npm start` | Runs the compiled API |
| `npm run seed` | Replaces the demo account, projects and todos |
| `npm test` | Runs the API test suite |
| `npm run typecheck` | Type checks both apps |
| `npm run db:up` / `npm run db:down` | Starts or stops the MongoDB container |

### Environment variables

`apps/api/.env` (copy from `apps/api/.env.example`):

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` also requires 32+ character JWT secrets |
| `PORT` | `4000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/todo_app` | Local Docker or an Atlas URI |
| `JWT_ACCESS_SECRET` | none (required) | Signs access tokens |
| `JWT_REFRESH_SECRET` | none (required) | Signs refresh tokens |
| `JWT_ACCESS_TTL_SECONDS` | `900` | Access token lifetime |
| `JWT_REFRESH_TTL_DAYS` | `30` | Refresh token lifetime |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma separated list of allowed origins |

`apps/web/.env` is optional in development, because Vite proxies `/api` to port 4000. For a deployed client set `VITE_API_URL=https://your-api-host/api`.

## Layout

```
apps/api/src
  config/       environment loading
  controllers/  request handlers, no business logic
  db/           mongoose connection
  middleware/   auth, zod validation, error handler
  models/       User, Project, Todo schemas
  routes/       express routers per resource
  scripts/      seed script
  services/     auth, todos, projects, stats
  utils/        tokens, dates, errors, object ids
  validators/   zod schemas
  app.ts        express app factory
  index.ts      server bootstrap
apps/api/tests  auth, todos, filters, projects, ownership isolation
apps/web/src
  api/          fetch client with token refresh, endpoint functions
  components/   sidebar, filter bar, list, item, form, stat cards
  context/      auth provider
  lib/          date and formatting helpers
  pages/        auth page, board page
  styles.css    the whole stylesheet
```

## API

All responses are JSON. Authenticated routes expect `Authorization: Bearer <access token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | no | Liveness check |
| POST | `/api/auth/register` | no | Create an account, returns user and both tokens |
| POST | `/api/auth/login` | no | Sign in |
| POST | `/api/auth/refresh` | no | Exchange a refresh token for a new pair |
| POST | `/api/auth/logout` | no | Revoke a refresh token |
| GET | `/api/auth/me` | yes | Current user |
| GET | `/api/projects` | yes | Projects with open and total counts |
| POST | `/api/projects` | yes | Create a project |
| PATCH | `/api/projects/:id` | yes | Rename or recolor a project |
| DELETE | `/api/projects/:id` | yes | Delete a project and its todos |
| GET | `/api/todos` | yes | List todos with filters |
| POST | `/api/todos` | yes | Create a todo |
| GET | `/api/todos/:id` | yes | One todo |
| PATCH | `/api/todos/:id` | yes | Update fields |
| POST | `/api/todos/:id/toggle` | yes | Flip between done and to do |
| DELETE | `/api/todos/:id` | yes | Delete a todo |
| GET | `/api/stats` | yes | Counts for the dashboard |

`GET /api/todos` query parameters:

| Parameter | Values | Default |
| --- | --- | --- |
| `status` | `all`, `todo`, `in_progress`, `done` | `all` |
| `priority` | `low`, `medium`, `high` | any |
| `projectId` | a project id or `none` | any |
| `q` | text matched against title, notes and tags | empty |
| `tag` | one tag | any |
| `due` | `overdue`, `today`, `week`, `none` | any |
| `sort` | `dueDate`, `priority`, `createdAt`, `title` | `createdAt` |
| `order` | `asc`, `desc` | `desc` |
| `page`, `limit` | numbers, limit up to 100 | `1`, `50` |
| `today` | `YYYY-MM-DD`, the caller's calendar day | server UTC day |

Errors look like this, with a field level list when validation fails:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "title", "message": "Title is required" }]
  }
}
```

## Tests

```bash
npm test
```

The suite runs against an in-memory MongoDB, so no database has to be running. 62 tests across six files:

- `auth.test.ts`: registration, duplicate email, hashing, login, wrong password, `/me`, refresh rotation and reuse, logout revocation.
- `todos.test.ts`: create with defaults, tag normalisation, validation, list and pagination, read, update, completed timestamp handling, toggle, delete.
- `filters.test.ts`: status, priority, search, regex characters in search, tag, project, due filters, the caller supplied calendar day, sorting, stats.
- `projects.test.ts`: create, duplicate names, counts, rename, delete with cascade.
- `isolation.test.ts`: one user cannot read, update, toggle or delete another user's todos or projects, and stats stay scoped.
- `security.test.ts`: malformed JSON and oversized bodies rejected, no stack traces outside development, tokens signed with the wrong secret or not signed at all rejected, and the login endpoint rate limited.

## Implementation notes

**Auth.** Passwords are hashed with bcrypt at 10 rounds. The access token lives for 15 minutes and carries the user id and email. The refresh token is stored on the user document as a SHA-256 hash, so a database leak does not hand out usable tokens. Every refresh rotates the token and removes the old hash, which makes replay fail. Logout deletes the hash. The client keeps both tokens in `localStorage` and retries one request after a 401; the production answer is httpOnly cookies, and that is the first thing I would change before using this for anything private.

**Dates.** A due date is a calendar day, so it is stored as UTC midnight for that day. The browser sends its own `today` with list and stats requests, which keeps "due today" and "overdue" correct when the server runs in UTC and the user does not.

**Sorting.** `GET /api/todos` runs an aggregation pipeline: build the match, add a due date sort key that pushes undated todos to the end, add a key that pushes completed todos down, then sort, page, and join the project. Search escapes regex characters before it hits MongoDB.

**Optimistic toggle.** In `apps/web/src/pages/BoardPage.tsx`, the row is updated in local state first, then `POST /api/todos/:id/toggle` runs. On success the server copy replaces the row. On failure the previous object is restored and a banner explains what happened, so a dropped request cannot leave a task looking done.

**Ownership.** Every query starts from the user id in the access token. Another user's id returns 404 rather than 403, so the API does not confirm that a record exists.

## Screenshots

Phone layout and the sign in page:

![Mobile](docs/screenshots/mobile.png)

![Sign in](docs/screenshots/login.png)

## Deploy

Frontend on Vercel or Netlify, API on Render, database on MongoDB Atlas, all on free tiers. Steps and the exact environment variables are in [DEPLOY.md](DEPLOY.md).

## Repository topics

`nodejs`, `express`, `typescript`, `mongodb`, `mongoose`, `react`, `vite`, `jwt`, `rest-api`, `full-stack`, `todo-app`

## License

MIT, see [LICENSE](LICENSE).
