import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Agent, Approval, DataAdapter, Decision, Run, Session, TodayStats } from './types'

type Status = 'loading' | 'ready' | 'error'

interface Store {
  adapter: DataAdapter
  session: Session | null
  authReady: boolean
  status: Status
  error: string | null
  agents: Agent[]
  approvals: Approval[]
  runs: Run[]
  stats: TodayStats | null
  signInDemo: () => Promise<void>
  signOut: () => Promise<void>
  reload: () => Promise<void>
  decide: (id: string, decision: Decision, note?: string) => Promise<Approval>
  undo: (id: string) => Promise<Approval>
  setAgentPaused: (id: string, paused: boolean) => Promise<Agent>
  setDailyLimit: (id: string, usd: number) => Promise<Agent>
}

const StoreContext = createContext<Store | null>(null)

interface Snapshot {
  agents: Agent[]
  approvals: Approval[]
  runs: Run[]
  stats: TodayStats
}

async function fetchSnapshot(adapter: DataAdapter): Promise<Snapshot> {
  const [agents, approvals, runs, stats] = await Promise.all([
    adapter.listAgents(),
    adapter.listApprovals(),
    adapter.listRuns(),
    adapter.getTodayStats(),
  ])
  return { agents, approvals, runs, stats }
}

export function StoreProvider({
  adapter,
  children,
}: {
  adapter: DataAdapter
  children: ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const [agents, setAgents] = useState<Agent[]>([])
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [stats, setStats] = useState<TodayStats | null>(null)

  useEffect(() => {
    let live = true
    adapter.getSession().then(
      (next) => {
        if (!live) return
        setSession(next)
        setAuthReady(true)
      },
      () => {
        if (live) setAuthReady(true)
      },
    )
    const stop = adapter.onSessionChange((next) => {
      setSession(next)
    })
    return () => {
      live = false
      stop()
    }
  }, [adapter])

  const apply = useCallback((data: Snapshot) => {
    setAgents(data.agents)
    setApprovals(data.approvals)
    setRuns(data.runs)
    setStats(data.stats)
    setError(null)
    setStatus('ready')
  }, [])

  const fail = useCallback((reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Something went wrong.')
    setStatus('error')
  }, [])

  const reload = useCallback(() => {
    setStatus('loading')
    return fetchSnapshot(adapter).then(apply, fail)
  }, [adapter, apply, fail])

  const userId = session?.user.userId
  useEffect(() => {
    if (!userId) return
    let live = true
    fetchSnapshot(adapter).then(
      (data) => {
        if (live) apply(data)
      },
      (reason: unknown) => {
        if (live) fail(reason)
      },
    )
    return () => {
      live = false
    }
  }, [userId, adapter, apply, fail])

  const refreshStats = useCallback(() => {
    adapter.getTodayStats().then(setStats, () => undefined)
  }, [adapter])

  const put = useCallback((next: Approval) => {
    setApprovals((list) => list.map((item) => (item.id === next.id ? next : item)))
  }, [])

  const decide = useCallback(
    async (id: string, decision: Decision, note?: string) => {
      const next = await adapter.decide(id, decision, note)
      put(next)
      refreshStats()
      return next
    },
    [adapter, put, refreshStats],
  )

  const undo = useCallback(
    async (id: string) => {
      const next = await adapter.undo(id)
      put(next)
      refreshStats()
      return next
    },
    [adapter, put, refreshStats],
  )

  const putAgent = useCallback((next: Agent) => {
    setAgents((list) => list.map((agent) => (agent.id === next.id ? next : agent)))
    return next
  }, [])

  const setAgentPaused = useCallback(
    async (id: string, paused: boolean) => putAgent(await adapter.setAgentPaused(id, paused)),
    [adapter, putAgent],
  )

  const setDailyLimit = useCallback(
    async (id: string, usd: number) => putAgent(await adapter.setDailyLimit(id, usd)),
    [adapter, putAgent],
  )

  const signInDemo = useCallback(async () => {
    setSession(await adapter.signInDemo())
  }, [adapter])

  const signOut = useCallback(async () => {
    await adapter.signOut()
    setSession(null)
  }, [adapter])

  const value = useMemo<Store>(
    () => ({
      adapter,
      session,
      authReady,
      status,
      error,
      agents,
      approvals,
      runs,
      stats,
      signInDemo,
      signOut,
      reload,
      decide,
      undo,
      setAgentPaused,
      setDailyLimit,
    }),
    [
      adapter,
      session,
      authReady,
      status,
      error,
      agents,
      approvals,
      runs,
      stats,
      signInDemo,
      signOut,
      reload,
      decide,
      undo,
      setAgentPaused,
      setDailyLimit,
    ],
  )

  return <StoreContext value={value}>{children}</StoreContext>
}

export function useStore(): Store {
  const store = use(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}

/** Waiting approvals, oldest first. */
export const waitingOf = (approvals: Approval[]) =>
  approvals
    .filter((item) => item.status === 'waiting')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
