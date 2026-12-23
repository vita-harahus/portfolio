import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { dailyLimitError } from './limits'
import type {
  Agent,
  AgentState,
  Approval,
  ApprovalCategory,
  ApprovalStatus,
  DataAdapter,
  Decision,
  Member,
  Risk,
  Role,
  Run,
  RunStep,
  Session,
} from './types'

export interface SupabaseEnv {
  VITE_SUPABASE_URL?: string | undefined
  VITE_SUPABASE_ANON_KEY?: string | undefined
}

/** A client exists only when both variables are set. Otherwise the app runs on demo data. */
export function createSupabaseClient(env: SupabaseEnv): SupabaseClient | null {
  const url = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_ANON_KEY?.trim()
  return url && key ? createClient(url, key) : null
}

// Row shapes as stored in supabase/migrations (0001_init.sql, then 0002_agents_runs.sql).
interface MemberRow {
  user_id: string
  role: Role
  display_name: string
  email: string
  workspaces: { id: string; name: string; daily_cap_usd: number; monthly_cap_usd: number } | null
}

interface AgentRow {
  id: string
  code: string
  name: string
  summary: string
  state: AgentState
  paused_at: string | null
  note: string | null
  actions_last_hour: number
  daily_limit_usd: number
  monthly_budget_usd: number
  month_spend_usd: number
}

interface ApprovalRow {
  id: string
  agent_id: string
  kind: 'draft' | 'change'
  title: string
  short_title: string
  reason: string
  risk: Risk
  categories: ApprovalCategory[]
  request: string
  rule: string
  rule_locked: boolean
  label: string | null
  body: string | null
  change_from: string | null
  change_to: string | null
  confidence: number
  status: ApprovalStatus
  created_at: string
  decided_at: string | null
  note: string | null
}

interface RunRow {
  id: string
  agent_id: string
  title: string
  status: Run['status']
  kind: 'auto' | 'approved'
  detail: string
  blocked_by: string | null
  duration_sec: number
  actions: number
  cost_usd: number
  steps: RunStep[]
  started_at: string
}

type TodayRun = Pick<RunRow, 'agent_id' | 'actions' | 'cost_usd'>

const AGENT_COLUMNS =
  'id, code, name, summary, state, paused_at, note, actions_last_hour, daily_limit_usd, monthly_budget_usd, month_spend_usd'

/** Today's actions and spend come from the runs table, so they always add up. */
const toAgent = (row: AgentRow, today: TodayRun[] = []): Agent => {
  const mine = today.filter((run) => run.agent_id === row.id)
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    summary: row.summary,
    // A legacy 'paused' state is read as running with paused_at set by migration 0002.
    state: row.state === 'paused' ? 'working' : row.state,
    pausedAt: row.paused_at,
    note: row.note,
    actionsLastHour: row.actions_last_hour,
    actionsToday: mine.reduce((sum, run) => sum + run.actions, 0),
    spendTodayUsd: Math.round(mine.reduce((sum, run) => sum + run.cost_usd, 0) * 100) / 100,
    dailyLimitUsd: row.daily_limit_usd,
    monthlyBudgetUsd: row.monthly_budget_usd,
    monthSpendUsd: row.month_spend_usd,
  }
}

export const toApproval = (row: ApprovalRow): Approval => {
  const common = {
    id: row.id,
    agentId: row.agent_id,
    title: row.title,
    shortTitle: row.short_title,
    reason: row.reason,
    risk: row.risk,
    categories: row.categories,
    request: row.request,
    rule: row.rule,
    ruleLocked: row.rule_locked,
    confidence: row.confidence,
    createdAt: row.created_at,
    status: row.status,
    decidedAt: row.decided_at,
    note: row.note,
  }
  return row.kind === 'draft'
    ? { ...common, kind: 'draft', label: row.label ?? 'Draft', body: row.body ?? '' }
    : { ...common, kind: 'change', from: row.change_from ?? '', to: row.change_to ?? '' }
}

const toRun = (row: RunRow): Run => ({
  id: row.id,
  agentId: row.agent_id,
  title: row.title,
  status: row.status,
  detail: row.detail,
  blockedBy: row.blocked_by,
  startedAt: row.started_at,
  durationSec: row.duration_sec,
  actions: row.actions,
  costUsd: row.cost_usd,
  steps: row.steps,
})

const startOfToday = () => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return start.toISOString()
}

function unwrap(result: { data: unknown; error: { message: string } | null }): unknown {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

/** Supabase adapter: auth by email magic link, data scoped by row-level security. */
export function createSupabaseAdapter(client: SupabaseClient): DataAdapter {
  let workspaceId: string | null = null
  let userId: string | null = null

  const loadSession = async (): Promise<Session | null> => {
    const { data } = await client.auth.getSession()
    const authUser = data.session?.user
    if (!authUser) {
      workspaceId = null
      userId = null
      return null
    }
    const rows = unwrap(
      await client
        .from('members')
        .select(
          'user_id, role, display_name, email, workspaces(id, name, daily_cap_usd, monthly_cap_usd)',
        )
        .eq('user_id', authUser.id)
        .limit(1),
    ) as MemberRow[]
    const row = rows[0]
    if (!row?.workspaces) throw new Error('This account is not a member of any workspace yet.')
    workspaceId = row.workspaces.id
    userId = row.user_id
    const user: Member = {
      userId: row.user_id,
      name: row.display_name,
      email: row.email,
      role: row.role,
    }
    return {
      user,
      workspace: {
        id: row.workspaces.id,
        name: row.workspaces.name,
        dailyCapUsd: row.workspaces.daily_cap_usd,
        monthlyCapUsd: row.workspaces.monthly_cap_usd,
      },
    }
  }

  const ws = () => {
    if (!workspaceId) throw new Error('Sign in first.')
    return workspaceId
  }

  const audit = async (
    action: string,
    target: { type: 'approval' | 'agent'; id: string },
    detail: Record<string, string>,
  ) => {
    unwrap(
      await client.from('audit_events').insert({
        workspace_id: ws(),
        actor: userId,
        action,
        target_type: target.type,
        target_id: target.id,
        detail,
      }),
    )
  }

  const todayRuns = async () =>
    unwrap(
      await client
        .from('runs')
        .select('agent_id, actions, cost_usd')
        .eq('workspace_id', ws())
        .gte('started_at', startOfToday()),
    ) as TodayRun[]

  const updateAgent = async (id: string, change: Partial<AgentRow>) => {
    const rows = unwrap(
      await client
        .from('agents')
        .update(change)
        .eq('id', id)
        .eq('workspace_id', ws())
        .select(AGENT_COLUMNS),
    ) as AgentRow[]
    const row = rows[0]
    if (!row) throw new Error('Only owners and admins can change agents.')
    return toAgent(row, await todayRuns())
  }

  return {
    mode: 'supabase',
    getSession: loadSession,
    onSessionChange(listener) {
      const { data } = client.auth.onAuthStateChange(() => {
        loadSession().then(listener, () => {
          listener(null)
        })
      })
      return () => {
        data.subscription.unsubscribe()
      }
    },
    async sendMagicLink(email) {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
      })
      return error ? { ok: false, error: error.message } : { ok: true }
    },
    signInDemo: () =>
      Promise.reject(new Error('The demo workspace is off while Supabase is connected.')),
    async signOut() {
      await client.auth.signOut()
    },
    async listAgents() {
      const [rows, today] = await Promise.all([
        client.from('agents').select(AGENT_COLUMNS).eq('workspace_id', ws()).order('name'),
        todayRuns(),
      ])
      return (unwrap(rows) as AgentRow[]).map((row) => toAgent(row, today))
    },
    async listApprovals() {
      const rows = unwrap(
        await client.from('approvals').select('*').eq('workspace_id', ws()).order('created_at'),
      ) as ApprovalRow[]
      return rows.map(toApproval)
    },
    async listRuns() {
      const rows = unwrap(
        await client
          .from('runs')
          .select('*')
          .eq('workspace_id', ws())
          .order('started_at', { ascending: false })
          .limit(100),
      ) as RunRow[]
      return rows.map(toRun)
    },
    async getTodayStats() {
      const [runs, waiting, workspace] = await Promise.all([
        client
          .from('runs')
          .select('kind, status, actions, cost_usd')
          .eq('workspace_id', ws())
          .gte('started_at', startOfToday()),
        client
          .from('approvals')
          .select('id', { count: 'exact', head: true })
          .eq('workspace_id', ws())
          .eq('status', 'waiting'),
        client.from('workspaces').select('daily_cap_usd').eq('id', ws()).single(),
      ])
      const rows = unwrap(runs) as Pick<RunRow, 'kind' | 'status' | 'actions' | 'cost_usd'>[]
      if (waiting.error) throw new Error(waiting.error.message)
      const cap = unwrap(workspace) as { daily_cap_usd: number }
      const actions = (keep: (row: (typeof rows)[number]) => boolean) =>
        rows.filter(keep).reduce((sum, row) => sum + row.actions, 0)
      return {
        // A run that finished with a warning still ran inside the rules.
        handledByRules: actions((row) => row.kind === 'auto' && row.status !== 'failed'),
        approvedByPeople: actions((row) => row.kind === 'approved'),
        waiting: waiting.count ?? 0,
        spendUsd: rows.reduce((sum, row) => sum + row.cost_usd, 0),
        dailyCapUsd: cap.daily_cap_usd,
      }
    },
    async decide(id: string, decision: Decision, note?: string) {
      const rows = unwrap(
        await client
          .from('approvals')
          .update({
            status: decision,
            decided_at: new Date().toISOString(),
            decided_by: userId,
            note: note?.trim() || null,
          })
          .eq('id', id)
          .eq('status', 'waiting')
          .select(),
      ) as ApprovalRow[]
      const row = rows[0]
      if (!row) throw new Error('This approval was already decided.')
      await audit(
        `approval.${decision}`,
        { type: 'approval', id },
        note?.trim() ? { note: note.trim() } : {},
      )
      return toApproval(row)
    },
    async undo(id: string) {
      const rows = unwrap(
        await client
          .from('approvals')
          .update({ status: 'waiting', decided_at: null, decided_by: null, note: null })
          .eq('id', id)
          .neq('status', 'waiting')
          .select(),
      ) as ApprovalRow[]
      const row = rows[0]
      if (!row) throw new Error('Nothing to undo.')
      await audit('approval.undone', { type: 'approval', id }, {})
      return toApproval(row)
    },
    async setAgentPaused(id: string, paused: boolean) {
      // The database stamps the time, so only "paused or not" is sent.
      const agent = await updateAgent(id, { paused_at: paused ? new Date().toISOString() : null })
      await audit(paused ? 'agent.paused' : 'agent.resumed', { type: 'agent', id }, {})
      return agent
    },
    async setDailyLimit(id: string, usd: number) {
      const problem = dailyLimitError(usd)
      if (problem) throw new Error(problem)
      const agent = await updateAgent(id, { daily_limit_usd: usd })
      await audit('agent.daily_limit', { type: 'agent', id }, { usd: String(usd) })
      return agent
    },
  }
}
