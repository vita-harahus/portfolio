import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { RunStatus } from '../components/RunStatus'
import { Tag } from '../components/Tag'
import { useToast } from '../components/Toast'
import { STATE_LABEL, agentView, limitShare, stateTone } from '../lib/agents'
import { clock, plural, usd, when } from '../lib/format'
import { useStore, waitingOf } from '../lib/store'
import { DailyLimit } from './DailyLimit'

const RECENT = 5

export function AgentDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { agents, approvals, runs, status, setAgentPaused, setDailyLimit } = useStore()
  const [busy, setBusy] = useState(false)
  const agent = agents.find((item) => item.id === id)

  if (!agent) {
    return (
      <div className="view">
        <BackLink />
        {status === 'loading' ? (
          <Card className="state">
            <div aria-busy="true">
              <div className="sk" />
              <p className="muted">Loading the agent…</p>
            </div>
          </Card>
        ) : (
          <Card className="state" title="Agent not found">
            <p className="muted">This agent doesn’t exist in this workspace.</p>
          </Card>
        )}
      </div>
    )
  }

  const view = agentView(agent, waitingOf(approvals))
  const paused = view.state === 'paused'
  const recent = runs.filter((run) => run.agentId === agent.id).slice(0, RECENT)
  const share = limitShare(agent)

  const togglePause = async (next: boolean) => {
    setBusy(true)
    try {
      await setAgentPaused(agent.id, next)
      toast(
        next
          ? {
              message: `Paused ${agent.name}. Nothing runs until you resume it.`,
              action: { label: 'Undo', run: () => void setAgentPaused(agent.id, false) },
            }
          : { message: `${agent.name} is running again.` },
      )
    } catch (failure) {
      toast({
        message: failure instanceof Error ? failure.message : 'Couldn’t change the agent.',
      })
    } finally {
      setBusy(false)
    }
  }

  const saveLimit = async (next: number) => {
    const before = agent.dailyLimitUsd
    await setDailyLimit(agent.id, next)
    toast({
      message: `Daily limit for ${agent.name}: ${usd(next, 0)} per day.`,
      action: {
        label: 'Undo',
        run: () =>
          void setDailyLimit(agent.id, before).then(() => {
            toast({ message: `Back to ${usd(before, 0)} per day for ${agent.name}.` })
          }),
      },
    })
  }

  return (
    <div className="view">
      <BackLink />
      <section className="hero sm ag-hero">
        <div className="crumb">{agent.summary}</div>
        <div className="ag-title">
          <Avatar initials={agent.code} state={view.state} label={agent.name} size="lg" />
          <h1>{agent.name}</h1>
        </div>
        <div className="ag-state">
          <Tag tone={stateTone(view.state)}>{STATE_LABEL[view.state]}</Tag>
          <span className="muted">{view.line}</span>
        </div>
        <div className="cta">
          <Button
            variant={paused ? 'primary' : 'secondary'}
            busy={busy}
            onClick={() => void togglePause(!paused)}
          >
            <Icon name={paused ? 'play' : 'pause'} size={16} />
            {paused ? 'Resume agent' : 'Pause agent'}
          </Button>
          {view.waiting > 0 && (
            <Link className="btn" to="/approvals">
              Review {plural(view.waiting, 'request')}
            </Link>
          )}
        </div>
        {paused && agent.pausedAt && (
          <p className="pz-note">
            <Icon name="pause" size={16} />
            <span>
              Paused at {clock(agent.pausedAt)}. Nothing runs until you resume it. Requests it
              already made stay in Approvals.
            </span>
          </p>
        )}
      </section>

      <section className="stats three" aria-label={`${agent.name} in numbers`}>
        <div className="st g">
          <div className="l">Actions today</div>
          <div className="v">{agent.actionsToday}</div>
          <div className="d">
            {paused ? 'None while paused' : `${agent.actionsLastHour} in the last hour`}
          </div>
        </div>
        <div className="st g">
          <div className="l">Spend today</div>
          <div className="v">{usd(agent.spendTodayUsd)}</div>
          <div className="d">of {usd(agent.dailyLimitUsd, 0)} daily limit</div>
          <span className="meter" role="img" aria-label={`${share}% of the daily limit used`}>
            <i style={{ width: `${share}%` }} />
          </span>
        </div>
        <div className="st g">
          <div className="l">This month</div>
          <div className="v">{usd(agent.monthSpendUsd, 0)}</div>
          <div className="d">of {usd(agent.monthlyBudgetUsd, 0)} monthly budget</div>
        </div>
      </section>

      <div className="grid">
        <Card title="Recent runs" meta={recent.length ? `Last ${recent.length}` : undefined}>
          {recent.length === 0 ? (
            <p className="muted empty">No runs yet.</p>
          ) : (
            <ul className="rows">
              {recent.map((run) => (
                <li key={run.id}>
                  <Link className="row row-2" to={`/runs/${run.id}`}>
                    <span className="row-b">
                      <span className="t">{run.title}</span>
                      <span className="s">{when(run.startedAt)}</span>
                    </span>
                    <span className="row-m">
                      <RunStatus status={run.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="btn btn-sm more" to={`/runs?agent=${agent.id}`}>
            All runs by {agent.name}
          </Link>
        </Card>

        <Card title="Daily limit" meta="Applies from the next run">
          <DailyLimit key={`${agent.id}-${agent.dailyLimitUsd}`} agent={agent} onSave={saveLimit} />
        </Card>
      </div>
    </div>
  )
}

function BackLink() {
  return (
    <Link className="back back-on" to="/agents">
      <Icon name="back" size={16} />
      All agents
    </Link>
  )
}
