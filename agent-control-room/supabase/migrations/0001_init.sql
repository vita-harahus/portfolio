-- Agent Control Room: first schema.
-- Every table belongs to a workspace. Row-level security lets people read only the
-- workspaces they are members of, and change only what their role allows.

create extension if not exists pgcrypto;

-- Tables ---------------------------------------------------------------------

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  daily_cap_usd numeric(10, 2) not null default 25 check (daily_cap_usd >= 0),
  monthly_cap_usd numeric(10, 2) not null default 500 check (monthly_cap_usd >= 0),
  created_at timestamptz not null default now()
);

create table public.members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'approver', 'viewer')),
  display_name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index members_user_idx on public.members (user_id);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  code text not null check (char_length(code) between 1 and 3),
  name text not null,
  state text not null default 'working' check (state in ('working', 'waiting', 'error', 'paused')),
  note text,
  actions_last_hour integer not null default 0 check (actions_last_hour >= 0),
  monthly_budget_usd numeric(10, 2) not null default 0 check (monthly_budget_usd >= 0),
  month_spend_usd numeric(10, 2) not null default 0 check (month_spend_usd >= 0),
  created_at timestamptz not null default now(),
  unique (workspace_id, code)
);

create table public.rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid references public.agents (id) on delete cascade,
  sentence text not null,
  outcome text not null check (outcome in ('allow', 'ask', 'never')),
  locked boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete cascade,
  kind text not null check (kind in ('draft', 'change')),
  title text not null,
  short_title text not null,
  reason text not null,
  risk smallint not null check (risk between 1 and 3),
  categories text[] not null default '{}',
  request text not null,
  rule text not null,
  rule_locked boolean not null default false,
  label text,
  body text,
  change_from text,
  change_to text,
  confidence smallint not null check (confidence between 0 and 100),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  check (kind <> 'draft' or body is not null),
  check (kind <> 'change' or (change_from is not null and change_to is not null)),
  check (status <> 'rejected' or note is not null)
);

-- The database stamps who decided and when, so a client cannot claim to be someone else.
create or replace function public.stamp_decision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'waiting' then
      new.decided_at := null;
      new.decided_by := null;
      new.note := null;
    else
      new.decided_at := now();
      new.decided_by := auth.uid();
    end if;
  end if;
  return new;
end;
$$;

create trigger approvals_stamp_decision
  before update on public.approvals
  for each row execute function public.stamp_decision();

create index approvals_waiting_idx on public.approvals (workspace_id, created_at)
  where status = 'waiting';

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete cascade,
  title text not null,
  status text not null check (status in ('succeeded', 'failed', 'waiting')),
  kind text not null default 'auto' check (kind in ('auto', 'approved')),
  detail text not null default '',
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  started_at timestamptz not null default now()
);

create index runs_day_idx on public.runs (workspace_id, started_at desc);

-- Append-only log of what people and agents did.
create table public.audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index audit_events_ws_idx on public.audit_events (workspace_id, created_at desc);

-- Membership helpers ----------------------------------------------------------
-- security definer so policies on members can call them without recursing.

create or replace function public.is_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_role(ws uuid, roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.role = any (roles)
  );
$$;

revoke all on function public.is_member(uuid) from public;
revoke all on function public.has_role(uuid, text[]) from public;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.has_role(uuid, text[]) to authenticated;

-- Row-level security ------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.agents enable row level security;
alter table public.rules enable row level security;
alter table public.approvals enable row level security;
alter table public.runs enable row level security;
alter table public.audit_events enable row level security;

-- workspaces
create policy "members read their workspace" on public.workspaces
  for select to authenticated using (public.is_member(id));
create policy "owners and admins edit the workspace" on public.workspaces
  for update to authenticated
  using (public.has_role(id, array['owner', 'admin']))
  with check (public.has_role(id, array['owner', 'admin']));

-- members
create policy "members see teammates" on public.members
  for select to authenticated using (public.is_member(workspace_id));
create policy "owners and admins invite" on public.members
  for insert to authenticated with check (public.has_role(workspace_id, array['owner', 'admin']));
create policy "owners and admins change roles" on public.members
  for update to authenticated
  using (public.has_role(workspace_id, array['owner', 'admin']))
  with check (public.has_role(workspace_id, array['owner', 'admin']));
create policy "owners and admins remove members" on public.members
  for delete to authenticated using (public.has_role(workspace_id, array['owner', 'admin']));

-- agents
create policy "members read agents" on public.agents
  for select to authenticated using (public.is_member(workspace_id));
create policy "owners and admins manage agents" on public.agents
  for all to authenticated
  using (public.has_role(workspace_id, array['owner', 'admin']))
  with check (public.has_role(workspace_id, array['owner', 'admin']));

-- rules: locked rules change only through the service role
create policy "members read rules" on public.rules
  for select to authenticated using (public.is_member(workspace_id));
create policy "owners and admins add rules" on public.rules
  for insert to authenticated
  with check (public.has_role(workspace_id, array['owner', 'admin']) and not locked);
create policy "owners and admins edit open rules" on public.rules
  for update to authenticated
  using (public.has_role(workspace_id, array['owner', 'admin']) and not locked)
  with check (public.has_role(workspace_id, array['owner', 'admin']) and not locked);
create policy "owners and admins delete open rules" on public.rules
  for delete to authenticated
  using (public.has_role(workspace_id, array['owner', 'admin']) and not locked);

-- approvals: agents create them (service role); people with a deciding role decide
create policy "members read approvals" on public.approvals
  for select to authenticated using (public.is_member(workspace_id));
create policy "deciders decide approvals" on public.approvals
  for update to authenticated
  using (public.has_role(workspace_id, array['owner', 'admin', 'approver']))
  with check (public.has_role(workspace_id, array['owner', 'admin', 'approver']));

-- A decision may only touch the decision columns.
revoke update on public.approvals from authenticated;
grant update (status, note, decided_at, decided_by) on public.approvals to authenticated;

-- runs: written by agents (service role), read by members
create policy "members read runs" on public.runs
  for select to authenticated using (public.is_member(workspace_id));

-- audit: members read; people add events as themselves; nobody edits or deletes
create policy "members read the audit log" on public.audit_events
  for select to authenticated using (public.is_member(workspace_id));
create policy "members log their own actions" on public.audit_events
  for insert to authenticated
  with check (public.is_member(workspace_id) and actor = (select auth.uid()));
