export type Role = 'owner' | 'admin' | 'approver' | 'viewer'
export type AgentState = 'working' | 'waiting' | 'error' | 'paused'
export type Risk = 1 | 2 | 3
export type ApprovalStatus = 'waiting' | 'approved' | 'rejected'
export type Decision = Exclude<ApprovalStatus, 'waiting'>
export type ApprovalCategory = 'money' | 'new'

export interface Workspace {
  id: string
  name: string
  dailyCapUsd: number
  monthlyCapUsd: number
}

export interface Member {
  userId: string
  name: string
  email: string
  role: Role
}

export interface Session {
  user: Member
  workspace: Workspace
}

export interface Agent {
  id: string
  /** Two-letter code shown in the avatar, e.g. SA. */
  code: string
  name: string
  /** What the agent does, in one line. */
  summary: string
  /** State from its last run. A paused agent keeps it, so resuming restores it. */
  state: Exclude<AgentState, 'paused'>
  /** When a person paused it, or null while it runs. */
  pausedAt: string | null
  /** Short status line when the agent needs a fix, e.g. "Sync failed · 1 warning". */
  note: string | null
  actionsLastHour: number
  actionsToday: number
  spendTodayUsd: number
  dailyLimitUsd: number
  monthlyBudgetUsd: number
  monthSpendUsd: number
}

interface ApprovalBase {
  id: string
  agentId: string
  title: string
  shortTitle: string
  /** Why it stopped, e.g. "Promises money". */
  reason: string
  risk: Risk
  categories: ApprovalCategory[]
  /** What the agent wants to do, in plain words. */
  request: string
  rule: string
  ruleLocked: boolean
  confidence: number
  createdAt: string
  status: ApprovalStatus
  decidedAt: string | null
  note: string | null
}

export interface DraftApproval extends ApprovalBase {
  kind: 'draft'
  label: string
  body: string
}

export interface ChangeApproval extends ApprovalBase {
  kind: 'change'
  from: string
  to: string
}

export type Approval = DraftApproval | ChangeApproval

export type RunStatus = 'succeeded' | 'warning' | 'failed'
export type StepKind = 'think' | 'read' | 'tool' | 'write' | 'wait' | 'error'

export interface RunStep {
  kind: StepKind
  /** A plain-words step, or the tool call, e.g. hubspot.deals.list. */
  name: string
  /** Null while the step is still open, e.g. waiting for a person. */
  durationSec: number | null
  input: string
  output: string
}

export interface Run {
  id: string
  agentId: string
  title: string
  status: RunStatus
  /** What happened, in plain words. */
  detail: string
  /** What stopped the run from finishing cleanly, e.g. "HubSpot sync failed". */
  blockedBy: string | null
  startedAt: string
  durationSec: number
  actions: number
  costUsd: number
  steps: RunStep[]
}

export interface TodayStats {
  handledByRules: number
  approvedByPeople: number
  waiting: number
  spendUsd: number
  dailyCapUsd: number
}

export type Result = { ok: true } | { ok: false; error: string }

/** One interface for both back ends: Supabase and the in-memory demo workspace. */
export interface DataAdapter {
  readonly mode: 'demo' | 'supabase'
  getSession: () => Promise<Session | null>
  onSessionChange(listener: (session: Session | null) => void): () => void
  sendMagicLink: (email: string) => Promise<Result>
  signInDemo: () => Promise<Session>
  signOut: () => Promise<void>
  listAgents: () => Promise<Agent[]>
  listApprovals: () => Promise<Approval[]>
  listRuns: () => Promise<Run[]>
  getTodayStats: () => Promise<TodayStats>
  decide: (id: string, decision: Decision, note?: string) => Promise<Approval>
  undo: (id: string) => Promise<Approval>
  setAgentPaused: (id: string, paused: boolean) => Promise<Agent>
  setDailyLimit: (id: string, usd: number) => Promise<Agent>
}
