# Agent Control Room

A control panel where a small-business owner watches their AI agents and approves what the
agents can’t do alone: a refund promise, a public post, a budget raise.

> **Concept project.** Self-initiated, not a client product. All data is synthetic: Northwind
> Studio, Alex Morgan, Nova Bakery and every address ending in `.example` are made up.

This repository is the real web app. The look and copy come from the approved single-file HTML
prototype, which still holds screens that are not built here yet (see [Status](#status)).

## Stack

Vite, React 19, TypeScript (strict), React Router, Supabase (auth + Postgres with row-level
security), Vitest + Testing Library, ESLint (typescript-eslint, react-hooks), Prettier.

## Run it in demo mode

No accounts or keys needed. Without Supabase settings the app uses an in-memory demo workspace
with the same interface as the real back end.

```sh
npm install
npm run dev
```

Open the printed address and press **Continue with demo workspace**. Decisions live in memory, so
a reload of the page starts the demo again.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run the migrations in order (`supabase/migrations/0001_init.sql`, then
   `0002_agents_runs.sql`), then `supabase/seed.sql`.
3. In **Authentication → Users**, add yourself by email. Sign-in is by magic link and only for
   people who already have a user, so strangers can’t create accounts.
4. Make yourself the workspace owner with the statement at the end of `supabase/seed.sql`.
5. In **Authentication → URL Configuration**, add your dev address (for example
   `http://localhost:5173`) to the redirect URLs.
6. Copy `.env.example` to `.env` and fill in the project URL and the **anon** key from
   **Project Settings → API**. Never put the service-role key in this app.
7. Restart `npm run dev`. The sign-in screen now asks for your email.

### Data model

`workspaces`, `members` (role: owner, admin, approver or viewer), `agents`, `approvals`, `runs`,
`rules` and `audit_events`. Every row belongs to a workspace, and row-level security lets people
see only workspaces they are members of. Owners, admins and approvers can decide approvals, and
only the decision columns can change; the database stamps who decided and when. Owners and admins
can pause an agent and set its daily limit, and nothing else on the agent; the database stamps when
it was paused. Runs carry their step trace, actions, duration and what blocked them; an agent’s
actions and spend today are summed from its runs. Locked rules can’t be edited from the app. The
audit log is append-only and each person can log only their own actions.

## Scripts

| Script                 | What it does                                   |
| ---------------------- | ---------------------------------------------- |
| `npm run dev`          | Dev server                                     |
| `npm run build`        | Type-check, then build to `dist/`              |
| `npm run preview`      | Serve the built app                            |
| `npm run lint`         | ESLint with type-aware rules                   |
| `npm run format`       | Format everything with Prettier                |
| `npm run format:check` | Check formatting without writing               |
| `npm run typecheck`    | TypeScript, no output                          |
| `npm test`             | Vitest: data, sign-in, approvals, agents, runs |

CI (`.github/workflows/agent-control-room.yml` at the portfolio root) runs lint, format check, typecheck, tests and build on every push
and pull request.

## Status

Built in the app:

- Sign in: email magic link with Supabase, or the demo workspace without it.
- Today: headline, numbers for the day, what needs you, agents and their state.
- Approvals inbox: filters, list and detail, approve or reject with a note, undo.
- Agents: each agent’s state, actions today and spend against its daily limit, with filters. The
  agent page pauses and resumes it (paused agents show as paused on Today too) and edits the daily
  limit in USD per day, with the monthly figure, a toast and Undo.
- Runs: run history with status (succeeded, done with warning, failed) and agent filters kept in
  the address. A run shows what happened, its step trace with input and output, and what blocked
  it, such as the failed HubSpot sync.
- Day and night themes from the prototype’s tokens; sidebar on desktop, bottom tab bar on phones.
- Supabase schema with row-level security, and seed data that matches the demo.

Next (these exist only in the HTML prototype for now):

- Live AI: agents that really run, with their drafts and confidence scores.
- Slack approvals.
- Rules builder with a simulation on the last 30 days.
- Evals of agent quality.
- Incidents and the audit log screen.
- Onboarding, integrations, analytics and settings screens.
- The animated cloud sky background (the app uses a calm gradient for now).
