# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries and ports

- **Presentation tier:** React 19, Vite, React Router, Bootstrap, and page components in `octofit-tracker/frontend/src`. The shared API client belongs in `src/api/client.ts`; route composition belongs in `src/App.tsx`.
- **Logic tier:** Express and TypeScript routes/services in `octofit-tracker/backend/src`. Routes expose `/api/*` behavior and translate invalid requests into deliberate HTTP errors; services implement business operations and Mongoose queries.
- **Data tier:** Mongoose models in `octofit-tracker/backend/src/models` and demo fixtures in `src/scripts/seed.ts`; MongoDB stores the application records.

Use only the established service ports:

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`

The browser uses relative `/api` paths, which Vite proxies to `http://localhost:8000`. Keep the API port private in Codespaces. `VITE_API_BASE_URL` may override the frontend API base URL. Do not add authentication in this exercise.

## Capability contracts

| Capability | Established data and API behavior |
| --- | --- |
| Users | The data contract requires `name`, `email`, and `fitnessGoal` on a user. The seed includes Mona (`mona@example.com`, goal `endurance`) and Hubot (`hubot@example.com`, goal `strength`) and associates them with teams. There is no users API route in the current contract; do not add one without a separate requirement. Validation of email format, uniqueness, and whether the `team` reference itself must be required are not established by the tests and should be verified before imposing them. |
| Teams | `GET /api/teams` lists teams; `POST /api/teams` creates one. Data validation requires `name` and `mascot`; `members` defaults to an empty array and preserves member ObjectIds. The API contract requires a missing `name` to return `400`; successful create/list responses preserve `name` and `mascot`, and the list response preserves supplied member IDs. Whether a missing `mascot` or invalid member reference has a particular HTTP status is not established by the API test and should be verified. |
| Activities | `GET /api/activities` lists activities; `POST /api/activities` accepts `userId`, `teamId`, `type`, and `minutes`. Data validation requires stored `user`, `team`, `type`, `minutes`, `points`, and `occurredAt`. A valid create responds `201`, retains the submitted user/team/type/minutes, computes positive `points`, and sets a parseable `occurredAt`. Missing input, malformed IDs, and IDs that do not refer to existing records must produce a 4xx, never a cast-error 500. The tests do not establish an activity-type enum, a points formula beyond positivity, or detailed numeric bounds; verify before adding those restrictions. |
| Leaderboard | `GET /api/leaderboard` returns entries with `teamName`, `totalPoints`, and one-based `rank`, ordered by summed activity points descending. Team names come from team records. Tie ordering and teams with no activities are not specified by the current API test and should be verified if they matter. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` returns `suggestions` for a matching user. Workout data validation requires `focus`, `minutes`, and `difficulty`; the model also has `title`, but the data test does not establish that `title` is required. The first suggestion must match the user's fitness goal or recent activity pattern and include a `reason` that explains the match. The contract checks Mona against `endurance`/`run` and Hubot against `strength`; an unknown email must return a 4xx, not a generic workout. URL-encoded email parameters must be handled. The activity lookback window and exact matching precedence are not defined and should be verified rather than assumed. |

## Implementation decisions

### Explicit implementation decisions

- Presentation tier decision: Use React 19, Vite, React Router, Bootstrap, and shared API client functions to render the four capability views and manage navigation.
- Logic tier decision: Use Express routes for HTTP handling and validation, with TypeScript services responsible for business operations and Mongoose queries.
- Data tier decision: Use Mongoose schemas and models for data validation and relationships, with MongoDB for persistence and an idempotent seed script for representative records.
- Activity tracking approach: Create and list activities through `/api/activities`; validate user and team references, retain activity details, calculate positive points, and record the occurrence date.
- Team management approach: Create and list teams through `/api/teams`; require team names and mascots, and preserve member references.
- Leaderboard approach: Aggregate activity points by team, return team names and total points, and rank teams in descending order of total points.
- Workout suggestions approach: Match suggestions to a user's fitness goal or recent activity pattern, include an explanatory reason, and handle unknown users with a 4xx response.

### Tier responsibilities

- **Presentation tier:** React 19, Vite, React Router, Bootstrap, and page components in `octofit-tracker/frontend/src` own rendering and navigation. The shared fetch behavior belongs in `src/api/client.ts`, route composition belongs in `src/App.tsx`, and capability views belong in `src/components`. Components may present loading, empty, fetched-data, and API-error states, but they must not own validation or persistence logic.
- **Logic tier:** Express and TypeScript routes/services in `octofit-tracker/backend/src` own HTTP and application behavior. Routes under `src/routes/api.ts` expose `/api/*` and map invalid requests to deliberate 4xx responses. Services in `src/services/octofitService.ts` own business operations and Mongoose queries.
- **Data tier:** Mongoose models in `octofit-tracker/backend/src/models` own stored fields and relationships. Demo fixtures in `src/scripts/seed.ts` own repeatable representative records, while MongoDB on port `27017` owns persistence.

Presentation fetches relative `/api` paths through the Vite proxy to the private Express port `8000`. Vite itself runs on port `5173`, and `VITE_API_BASE_URL` may override the frontend API base URL. Authentication is outside this exercise.

### Validation and business rules supported by requirements

- User seed data requires `name`, `email`, and `fitnessGoal`; Mona uses `mona@example.com` with `endurance`, and Hubot uses `hubot@example.com` with `strength`. No users API route should be added unless separately required.
- Teams require `name` and `mascot` for data validation. `members` defaults to an empty array and preserves supplied ObjectIds. `POST /api/teams` accepts creation, and a missing `name` returns `400`; successful create and list operations preserve `name`, `mascot`, and supplied member IDs.
- Activities require stored `user`, `team`, `type`, `minutes`, `points`, and `occurredAt`. Creation accepts `userId`, `teamId`, `type`, and `minutes`, retains those submitted values where applicable, computes positive points, and stores a parseable `occurredAt`. Missing inputs, malformed IDs, and references to nonexistent records must return a 4xx response rather than a cast-error 500.
- The leaderboard requires entries with `teamName`, `totalPoints`, and one-based `rank`, ordered by summed activity points descending. Team names come from team records.
- Workout data requires `focus`, `minutes`, and `difficulty`; `title` is not established as required. Suggestions require a matching user and must return a first suggestion relevant to the user's goal or recent activity pattern with an explanatory `reason`. Mona must match her endurance/run profile and Hubot his strength profile. Unknown users return a 4xx response, and URL-encoded email parameters must be handled.
- Seeds must be stable, idempotent, and non-destructive. Re-running seed must not change record counts, existing unrelated records must survive, and moving a seeded user to a new team must remove it from the previous team's membership.
- Loading UI must use `role="status"`, errors must use `role="alert"`, and components must keep their API calls in the shared client. The workout view requests Mona's endpoint, `/api/workouts/suggestions/mona@example.com` or an encoded equivalent.

### Unresolved decisions

Do not invent the following constraints until requirements or tests establish them:

- Email format or uniqueness, whether a user's `team` reference is required, and stricter team member validation.
- HTTP status details for a missing team mascot or invalid member references.
- Activity type enums, an exact positive-points formula, and numeric bounds for activity values.
- Leaderboard tie ordering and whether teams with no activities are included.
- Workout suggestion lookback windows and exact precedence between goal and recent activity matches.
- Whether `title` or other workout fields must be required.

Check source and tests before adding formats, enums, ranges, matching windows, tie behavior, or status-code details beyond the documented contracts.

## Implementation order

Complete each stage before moving to the next and keep edits scoped to the tier under test.

1. **Mongoose models and validation:** Complete `User.ts`, `Team.ts`, `Activity.ts`, and `Workout.ts` in `octofit-tracker/backend/src/models`, including only the required fields and relationships established by the data contract.
2. **Seed data and idempotency:** Complete `octofit-tracker/backend/src/scripts/seed.ts` so representative records are stable, repeated runs are unchanged, unrelated records are retained, and team memberships track moved seeded users.
3. **Backend services and Express routes:** Implement business operations and Mongoose queries in `octofit-tracker/backend/src/services/octofitService.ts`, then expose and validate `/api/*` behavior in `octofit-tracker/backend/src/routes/api.ts`. Preserve existing response envelopes and map invalid casts/lookups to 4xx responses.
4. **Frontend API client and capability views:** Implement shared fetch/error behavior in `octofit-tracker/frontend/src/api/client.ts`, then wire `Activities.tsx`, `Teams.tsx`, `Leaderboard.tsx`, and `Workouts.tsx` to their API endpoints without moving persistence or validation into components.
5. **Final integration and build verification:** Verify the full three-tier flow, then run backend and frontend production builds.

## Test plan

- **Backend model validation tests:** Run `npm run test:data --prefix octofit-tracker/backend` to verify required fields, valid documents, team defaults, and ObjectId references in Mongoose models.
- **Seed and idempotency tests:** Use the backend data suite to verify representative seed data, repeated-run stability, sentinel retention, and removal from previous team membership.
- **API contract and HTTP error tests:** Run `npm run test:api --prefix octofit-tracker/backend` to cover teams and activities create/list behavior and ensure missing input, malformed IDs, and nonexistent references return 4xx responses.
- **Leaderboard and workout suggestion tests:** Cover descending team points and one-based ranks in the API suite, plus matching workout suggestions, explanatory reasons, URL-encoded emails, and unknown-user 4xx responses.
- **Frontend rendering, loading, empty and error tests:** Run `npm test --prefix octofit-tracker/frontend` for data rendering across all four capability views, Mona's workout request, loading `role="status"`, error `role="alert"`, and meaningful empty states.
- **Production build checks:** Run `npm run build --prefix octofit-tracker/backend`, then `npm run build --prefix octofit-tracker/frontend` to verify TypeScript compilation and bundling.

Run contract tests in data, API, and frontend order before build verification. A stage is complete only when its focused tests pass; a later build does not replace an earlier contract test.

## Acceptance criteria

- The presentation, logic, and data tier boundaries remain intact, with fetch behavior, HTTP handling, business operations, models, and seed responsibilities kept in their established locations.
- All relevant backend model, seed, API, frontend rendering, and HTTP-state tests pass.
- No unsupported email, activity, points, leaderboard, workout-matching, tie, lookback, or status-code rules are introduced without a test or separate requirement.
- Existing `/api/teams`, `/api/activities`, `/api/leaderboard`, and `/api/workouts/suggestions/:userEmail` contracts remain consistent with their documented response shapes and paths.
- Seed behavior remains idempotent and non-destructive, and invalid activity or workout lookups remain 4xx rather than 500 responses.
