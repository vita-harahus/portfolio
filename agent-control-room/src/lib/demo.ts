import { DEMO_TODAY, OWNER, WORKSPACE, seedAgents, seedApprovals } from './seed'
import { seedRuns } from './seed-runs'
import { dailyLimitError } from './limits'
import type { Agent, Approval, DataAdapter, Decision, Session } from './types'

const STORAGE_KEY = 'acr.demo-session'

/** Approvals keep their place in the queue, so a short pause stands in for the network. */
const settle = <T>(value: T, delayMs: number) =>
  new Promise<T>((resolve) =>
    setTimeout(() => {
      resolve(value)
    }, delayMs),
  )

interface DemoOptions {
  now?: number
  delayMs?: number
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

/** In-memory adapter with synthetic seed data. Same interface as the Supabase adapter. */
export function createDemoAdapter({
  now = Date.now(),
  delayMs = 0,
  storage = safeSessionStorage(),
}: DemoOptions = {}): DataAdapter {
  let agents = seedAgents()
  let approvals = seedApprovals(now)
  const runs = seedRuns(now)
  const listeners = new Set<(session: Session | null) => void>()
  const demoSession: Session = { user: OWNER, workspace: WORKSPACE }
  let session: Session | null = storage?.getItem(STORAGE_KEY) === '1' ? demoSession : null

  const emit = () => {
    listeners.forEach((listener) => {
      listener(session)
    })
  }

  const find = (id: string) => {
    const approval = approvals.find((item) => item.id === id)
    if (!approval) throw new Error(`No approval with id ${id}`)
    return approval
  }

  const updateAgent = (id: string, change: (agent: Agent) => Agent) => {
    const current = agents.find((agent) => agent.id === id)
    if (!current) throw new Error(`No agent with id ${id}`)
    const next = change(current)
    agents = agents.map((agent) => (agent.id === id ? next : agent))
    return { ...next }
  }

  const replace = (next: Approval) => {
    approvals = approvals.map((item) => (item.id === next.id ? next : item))
    return { ...next }
  }

  return {
    mode: 'demo',
    getSession: () => settle(session, delayMs),
    onSessionChange(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sendMagicLink: () =>
      settle(
        { ok: false, error: 'Email links need Supabase. Use the demo workspace instead.' },
        delayMs,
      ),
    async signInDemo() {
      session = demoSession
      storage?.setItem(STORAGE_KEY, '1')
      emit()
      return settle(session, delayMs)
    },
    async signOut() {
      session = null
      storage?.removeItem(STORAGE_KEY)
      emit()
      await settle(null, delayMs)
    },
    listAgents: () =>
      settle(
        agents.map((agent) => ({ ...agent })),
        delayMs,
      ),
    listApprovals: () =>
      settle(
        approvals.map((item) => ({ ...item })),
        delayMs,
      ),
    listRuns: () =>
      settle(
        runs.map((run) => ({ ...run, steps: run.steps.map((step) => ({ ...step })) })),
        delayMs,
      ),
    getTodayStats: () =>
      settle(
        {
          handledByRules: DEMO_TODAY.handledByRules,
          approvedByPeople:
            DEMO_TODAY.approvedByPeople +
            approvals.filter((item) => item.status === 'approved').length,
          waiting: approvals.filter((item) => item.status === 'waiting').length,
          spendUsd: DEMO_TODAY.spendUsd,
          dailyCapUsd: WORKSPACE.dailyCapUsd,
        },
        delayMs,
      ),
    async decide(id: string, decision: Decision, note?: string) {
      const current = find(id)
      if (current.status !== 'waiting') throw new Error('This approval was already decided.')
      if (decision === 'rejected' && !note?.trim())
        throw new Error('Add a note so the agent knows what to change.')
      const next = replace({
        ...current,
        status: decision,
        decidedAt: new Date().toISOString(),
        note: note?.trim() || null,
      })
      return settle(next, delayMs)
    },
    async undo(id: string) {
      const current = find(id)
      const next = replace({ ...current, status: 'waiting', decidedAt: null, note: null })
      return settle(next, delayMs)
    },
    async setAgentPaused(id: string, paused: boolean) {
      const next = updateAgent(id, (agent) => ({
        ...agent,
        pausedAt: paused ? (agent.pausedAt ?? new Date().toISOString()) : null,
      }))
      return settle(next, delayMs)
    },
    async setDailyLimit(id: string, usd: number) {
      const problem = dailyLimitError(usd)
      if (problem) throw new Error(problem)
      const next = updateAgent(id, (agent) => ({ ...agent, dailyLimitUsd: usd }))
      return settle(next, delayMs)
    },
  }
}

function safeSessionStorage() {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}
