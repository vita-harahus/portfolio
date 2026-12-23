import { describe, expect, it } from 'vitest'
import { createDemoAdapter } from './demo'
import { DEMO_TODAY, seedAgents } from './seed'
import { seedRuns } from './seed-runs'
import { waitingOf } from './store'

const NOVA = '00000000-0000-4000-8000-0000000000b1'
const CONTENT = '00000000-0000-4000-8000-0000000000a3'
const REPORTING = '00000000-0000-4000-8000-0000000000a4'

describe('demo adapter', () => {
  it('serves the synthetic Northwind Studio workspace', async () => {
    const adapter = createDemoAdapter({ storage: null })
    expect(adapter.mode).toBe('demo')
    expect(await adapter.getSession()).toBeNull()

    const session = await adapter.signInDemo()
    expect(session.workspace.name).toBe('Northwind Studio')
    expect(session.user.name).toBe('Alex Morgan')

    const agents = await adapter.listAgents()
    expect(agents.map((agent) => agent.name)).toEqual([
      'Support Agent',
      'Lead Qualifier',
      'Content Agent',
      'Reporting Agent',
      'Invoice Chaser',
    ])
    expect(waitingOf(await adapter.listApprovals())).toHaveLength(7)
    expect((await adapter.listRuns()).filter((run) => run.status === 'failed')).toHaveLength(3)
  })

  it('approves, counts it and undoes it', async () => {
    const adapter = createDemoAdapter({ storage: null })
    const before = await adapter.getTodayStats()

    const approved = await adapter.decide(NOVA, 'approved')
    expect(approved.status).toBe('approved')
    expect(approved.decidedAt).not.toBeNull()
    expect(waitingOf(await adapter.listApprovals())).toHaveLength(6)

    const after = await adapter.getTodayStats()
    expect(after.approvedByPeople).toBe(before.approvedByPeople + 1)
    expect(after.waiting).toBe(before.waiting - 1)

    const restored = await adapter.undo(NOVA)
    expect(restored.status).toBe('waiting')
    expect(waitingOf(await adapter.listApprovals())).toHaveLength(7)
  })

  it('needs a note to reject and refuses a second decision', async () => {
    const adapter = createDemoAdapter({ storage: null })
    await expect(adapter.decide(NOVA, 'rejected', '  ')).rejects.toThrow(/note/)

    const rejected = await adapter.decide(NOVA, 'rejected', 'No refund promises, please.')
    expect(rejected.note).toBe('No refund promises, please.')
    await expect(adapter.decide(NOVA, 'approved')).rejects.toThrow(/already decided/)
  })

  it('returns copies, so callers cannot change the store', async () => {
    const adapter = createDemoAdapter({ storage: null })
    const [first] = await adapter.listApprovals()
    if (!first) throw new Error('seed is empty')
    first.status = 'approved'
    expect(waitingOf(await adapter.listApprovals())).toHaveLength(7)
  })

  it('keeps the demo session for the tab and clears it on sign out', async () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    }
    await createDemoAdapter({ storage }).signInDemo()
    const again = createDemoAdapter({ storage })
    expect(await again.getSession()).not.toBeNull()

    await again.signOut()
    expect(await createDemoAdapter({ storage }).getSession()).toBeNull()
  })

  it('has no email links without Supabase', async () => {
    const result = await createDemoAdapter({ storage: null }).sendMagicLink(
      'alex@northwind.example',
    )
    expect(result.ok).toBe(false)
  })

  it('pauses an agent and resumes it in the state it had', async () => {
    const adapter = createDemoAdapter({ storage: null })
    const paused = await adapter.setAgentPaused(REPORTING, true)
    expect(paused.pausedAt).not.toBeNull()
    expect(paused.state).toBe('error')

    const again = await adapter.setAgentPaused(REPORTING, true)
    expect(again.pausedAt).toBe(paused.pausedAt)

    const resumed = await adapter.setAgentPaused(REPORTING, false)
    expect(resumed.pausedAt).toBeNull()
    expect(resumed.state).toBe('error')
    expect((await adapter.listAgents()).find((agent) => agent.id === REPORTING)?.pausedAt).toBe(
      null,
    )
  })

  it('saves a daily limit in whole dollars inside the allowed range', async () => {
    const adapter = createDemoAdapter({ storage: null })
    expect((await adapter.setDailyLimit(CONTENT, 12)).dailyLimitUsd).toBe(12)
    await expect(adapter.setDailyLimit(CONTENT, 0)).rejects.toThrow(/between \$1 and \$100/)
    await expect(adapter.setDailyLimit(CONTENT, 7.5)).rejects.toThrow(/whole dollars/)
    expect((await adapter.listAgents()).find((agent) => agent.id === CONTENT)?.dailyLimitUsd).toBe(
      12,
    )
  })

  it('has runs that add up to each agent’s day and to Today', () => {
    const now = Date.parse('2026-12-16T15:00:00Z')
    const today = seedRuns(now).filter((run) => now - Date.parse(run.startedAt) < 12 * 3_600_000)
    const sum = (pick: (run: (typeof today)[number]) => number, agentId?: string) =>
      today
        .filter((run) => !agentId || run.agentId === agentId)
        .reduce((total, run) => total + pick(run), 0)

    for (const agent of seedAgents()) {
      expect(sum((run) => run.actions, agent.id)).toBe(agent.actionsToday)
      expect(sum((run) => run.costUsd, agent.id)).toBeCloseTo(agent.spendTodayUsd, 2)
    }
    expect(sum((run) => run.costUsd)).toBeCloseTo(DEMO_TODAY.spendUsd, 2)
    expect(sum((run) => run.actions)).toBe(DEMO_TODAY.handledByRules + DEMO_TODAY.approvedByPeople)
  })
})
