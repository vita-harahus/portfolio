import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Tag } from '../components/Tag'
import { STATE_LABEL, agentViews, limitShare, stateTone, type AgentView } from '../lib/agents'
import { plural, usd } from '../lib/format'
import { useStore, waitingOf } from '../lib/store'
import type { AgentState } from '../lib/types'

type Filter = 'all' | 'running' | 'you' | 'paused'

const FILTERS: { id: Filter; label: string; empty: string }[] = [
  { id: 'all', label: 'All', empty: 'No agents in this workspace yet.' },
  { id: 'running', label: 'Running', empty: 'No agent is running right now.' },
  {
    id: 'you',
    label: 'Needs you',
    empty: 'Nothing needs you. Every agent works inside its rules.',
  },
  { id: 'paused', label: 'Paused', empty: 'No agent is paused.' },
]

const fits = (state: AgentState, filter: Filter) =>
  filter === 'all' ||
  (filter === 'running' && state === 'working') ||
  (filter === 'you' && (state === 'waiting' || state === 'error')) ||
  (filter === 'paused' && state === 'paused')

export function Agents() {
  const { session, agents, approvals, status, error, reload } = useStore()
  const [filter, setFilter] = useState<Filter>('all')

  if (status === 'error') {
    return (
      <Card className="state" title="Couldn’t load agents">
        <p className="muted">{error}</p>
        <div className="cta">
          <Button variant="primary" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      </Card>
    )
  }

  const loading = status === 'loading' && agents.length === 0
  const views = agentViews(agents, waitingOf(approvals))
  const shown = views.filter((view) => fits(view.state, filter))
  const option = FILTERS.find((item) => item.id === filter) ?? FILTERS[0]

  return (
    <div className="view">
      <section className="hero sm">
        <div className="crumb">
          {session?.workspace.name ?? 'Workspace'} ·{' '}
          {loading ? '…' : plural(agents.length, 'agent')}
        </div>
        <h1>Agents</h1>
        <p className="lede">
          See who is busy, who waits for you and what each one spends today. Open an agent to pause
          it or change its daily limit.
        </p>
      </section>

      {loading ? (
        <Card className="state">
          <div aria-busy="true">
            <div className="sk" />
            <div className="sk sk-80" />
            <p className="muted">Loading agents…</p>
          </div>
        </Card>
      ) : (
        <>
          <div className="seg seg-fit" role="group" aria-label="Filter agents">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => {
                  setFilter(item.id)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">
            {shown.length === views.length
              ? `All ${plural(views.length, 'agent')} shown`
              : `${shown.length} of ${views.length} agents shown`}
          </p>
          {shown.length === 0 ? (
            <Card className="state" title="No agents here">
              <p className="muted">{option?.empty}</p>
              <div className="cta">
                <Button
                  onClick={() => {
                    setFilter('all')
                  }}
                >
                  Show all agents
                </Button>
              </div>
            </Card>
          ) : (
            <ul className="ag-grid">
              {shown.map((view) => (
                <AgentCard key={view.agent.id} view={view} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function AgentCard({ view }: { view: AgentView }) {
  const { agent, state } = view
  const share = limitShare(agent)
  return (
    <li className={`card g ag-card${state === 'paused' ? ' is-paused' : ''}`}>
      <div className="ag-top">
        <Avatar initials={agent.code} state={state} label={agent.name} size="lg" />
        <div className="ag-id">
          <h2 className="ag-h">
            <Link className="ag-link" to={`/agents/${agent.id}`}>
              {agent.name}
            </Link>
          </h2>
          <Tag tone={stateTone(state)}>{STATE_LABEL[state]}</Tag>
        </div>
      </div>
      <p className="ag-sum">{agent.summary}</p>
      <dl className="kpi">
        <div>
          <dt>Actions today</dt>
          <dd className="kpi-v">{agent.actionsToday}</dd>
        </div>
        <div>
          <dt>Spend today</dt>
          <dd className="kpi-v">{usd(agent.spendTodayUsd)}</dd>
          <dd className="kpi-u">of {usd(agent.dailyLimitUsd, 0)} a day</dd>
          <dd>
            <span className="meter" role="img" aria-label={`${share}% of the daily limit used`}>
              <i style={{ width: `${share}%` }} />
            </span>
          </dd>
        </div>
      </dl>
      <p className="ag-line">{view.line}</p>
    </li>
  )
}
