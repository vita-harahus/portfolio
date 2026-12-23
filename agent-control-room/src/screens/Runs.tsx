import { useId } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { RunStatus } from '../components/RunStatus'
import { plural, usd, when } from '../lib/format'
import { useStore } from '../lib/store'
import type { RunStatus as Status } from '../lib/types'

type StatusFilter = 'all' | Status

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'warning', label: 'Warning' },
  { id: 'failed', label: 'Failed' },
]

const isStatus = (value: string | null): value is StatusFilter =>
  STATUSES.some((item) => item.id === value)

/** Run history. Filters live in the address, so Back from a run keeps them. */
export function Runs() {
  const { agents, runs, status, error, reload } = useStore()
  const [params, setParams] = useSearchParams()
  const agentSelectId = useId()
  const { search } = useLocation()

  const rawStatus = params.get('status')
  const statusFilter: StatusFilter = isStatus(rawStatus) ? rawStatus : 'all'
  const rawAgent = params.get('agent')
  const agentFilter = agents.some((agent) => agent.id === rawAgent) ? rawAgent : null

  const setFilter = (key: 'status' | 'agent', value: string | null) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value && value !== 'all') next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  if (status === 'error') {
    return (
      <Card className="state" title="Couldn’t load runs">
        <p className="muted">{error}</p>
        <div className="cta">
          <Button variant="primary" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      </Card>
    )
  }

  const loading = status === 'loading' && runs.length === 0
  const shown = runs.filter(
    (run) =>
      (statusFilter === 'all' || run.status === statusFilter) &&
      (!agentFilter || run.agentId === agentFilter),
  )
  const agentOf = (id: string) => agents.find((agent) => agent.id === id)

  return (
    <div className="view">
      <section className="hero sm">
        <div className="crumb">Runs · {loading ? '…' : plural(runs.length, 'run')} in history</div>
        <h1>Runs</h1>
        <p className="lede">
          Every time an agent worked: what it did, how long it took and what it cost. Open a run to
          see each step.
        </p>
      </section>

      <section className="card g rn" aria-labelledby="rn-h" aria-busy={loading || undefined}>
        <div className="hd">
          <h2 id="rn-h">Run history</h2>
          <span className="muted" aria-live="polite">
            {loading ? 'Loading…' : `${plural(shown.length, 'run')} shown`}
          </span>
        </div>
        <div className="rn-tb">
          <div className="seg seg-fit" role="group" aria-label="Filter by status">
            {STATUSES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={statusFilter === item.id}
                onClick={() => {
                  setFilter('status', item.id)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="sel">
            <label className="sr-only" htmlFor={agentSelectId}>
              Agent
            </label>
            <select
              id={agentSelectId}
              className="inp"
              value={agentFilter ?? 'all'}
              onChange={(event) => {
                setFilter('agent', event.target.value)
              }}
            >
              <option value="all">All agents</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div>
            <div className="sk" />
            <div className="sk sk-80" />
          </div>
        ) : shown.length === 0 ? (
          <div className="ib-none">
            <p className="muted">No runs match these filters.</p>
            <Button
              size="sm"
              onClick={() => {
                setParams({}, { replace: true })
              }}
            >
              Show all runs
            </Button>
          </div>
        ) : (
          <ul className="rows rn-list" aria-label="Runs">
            {shown.map((run) => {
              const agent = agentOf(run.agentId)
              return (
                <li key={run.id}>
                  <Link
                    className="row rn-row"
                    to={`/runs/${run.id}`}
                    state={{ back: `/runs${search}` }}
                  >
                    <Avatar initials={agent?.code ?? '?'} label={agent?.name ?? 'Agent'} />
                    <span className="row-b">
                      <span className="t">{run.title}</span>
                      <span className="s">
                        {agent?.name ?? 'Agent'} · {when(run.startedAt)}
                      </span>
                    </span>
                    <span className="row-m">
                      <RunStatus status={run.status} />
                      <span className="rn-meta">
                        {plural(run.actions, 'action')} · {usd(run.costUsd)}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
