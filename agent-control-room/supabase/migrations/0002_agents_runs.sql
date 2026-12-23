-- Agent Control Room: pause, daily limits and run traces.
-- Agents get a one-line summary, a daily spend limit and a pause that keeps their last state.
-- Runs get a trace of steps, a count of actions, a duration and what blocked them.

-- Agents -----------------------------------------------------------------------

alter table public.agents
  add column summary text not null default '',
  add column daily_limit_usd numeric(10, 2) not null default 5
    check (daily_limit_usd between 1 and 100),
  add column paused_at timestamptz;

-- Pausing lives in paused_at now, so a paused agent keeps the state of its last run.
update public.agents set paused_at = now(), state = 'working' where state = 'paused';
alter table public.agents drop constraint agents_state_check;
alter table public.agents
  add constraint agents_state_check check (state in ('working', 'waiting', 'error'));

-- The database stamps when an agent was paused, so a client cannot backdate it.
create or replace function public.stamp_pause()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.paused_at is not null and old.paused_at is null then
    new.paused_at := now();
  elsif new.paused_at is not null then
    new.paused_at := old.paused_at;
  end if;
  return new;
end;
$$;

create trigger agents_stamp_pause
  before update on public.agents
  for each row execute function public.stamp_pause();

-- People may only pause, resume and set the daily limit from the app. Owners and admins
-- still pass the row policy from 0001; spend and state are written by agents (service role).
revoke update on public.agents from authenticated;
grant update (paused_at, daily_limit_usd) on public.agents to authenticated;

-- Runs -------------------------------------------------------------------------

alter table public.runs
  add column blocked_by text,
  add column duration_sec numeric(10, 1) not null default 0 check (duration_sec >= 0),
  add column actions integer not null default 1 check (actions >= 0),
  add column steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array');

-- A run either succeeded, finished with a warning or failed. Waiting is an approval, not a run.
alter table public.runs drop constraint runs_status_check;
update public.runs set status = 'warning' where status = 'waiting';
alter table public.runs
  add constraint runs_status_check check (status in ('succeeded', 'warning', 'failed'));

create index runs_agent_idx on public.runs (agent_id, started_at desc);

-- Row-level security is unchanged: members read runs, only agents (service role) write them.
