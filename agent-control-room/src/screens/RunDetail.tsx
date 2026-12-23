import { Link, useLocation, useParams } from 'react-router-dom'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { RunStatus } from '../components/RunStatus'
import { duration, plural, usd, when } from '../lib/format'
import { useStore } from '../lib/store'
import type { RunStep, StepKind } from '../lib/types'

const KIND_LABEL: Record<StepKind, string> = {
  think: 'Think',
  read: 'Read',
  tool: 'Tool call',
  write: 'Write',
  wait: 'Wait for approval',
  error: 'Error',
}

/** Tool calls read like code (hubspot.deals.list); plain steps read like words. */
const isCall = (name: string) => /^[a-z]+(\.[a-z_]+)+$/i.test(name)

export function RunDetail() {
  const { id } = useParams()
  const { agents, runs, status } = useStore()
  const run = runs.find((item) => item.id === id)

  if (!run) {
    return (
      <div className="view">
        <BackLink />
        {status === 'loading' ? (
          <Card className="state">
            <div aria-busy="true">
              <div className="sk" />
              <p className="muted">Loading the run…</p>
            </div>
          </Card>
        ) : (
          <Card className="state" title="Run not found">
            <p className="muted">This run doesn’t exist in this workspace.</p>
          </Card>
        )}
      </div>
    )
  }

  const agent = agents.find((item) => item.id === run.agentId)
  const agentName = agent?.name ?? 'Agent'
  const errors = run.steps.filter((step) => step.kind === 'error').length

  return (
    <div className="view">
      <BackLink />
      <section className="hero sm">
        <div className="crumb">
          {agentName} · {when(run.startedAt)}
        </div>
        <h1>{run.title}</h1>
        <div className="rn-status">
          <RunStatus status={run.status} />
        </div>
        <p className="lede">{run.detail}</p>
        {run.blockedBy && (
          <div className="blk" role="note">
            <Icon name="alert" size={18} />
            <div>
              <p className="t">Blocked by: {run.blockedBy}</p>
              <p className="s">
                Runs that depend on it stay blocked until it is fixed. Rerunning now would fail the
                same way.
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="grid rn-grid">
        <Card
          title="Steps"
          meta={`${plural(run.steps.length, 'step')}${errors ? ` · ${plural(errors, 'error')}` : ''}`}
        >
          <ol className="trace">
            {run.steps.map((step, index) => (
              <Step key={`${index}-${step.name}`} step={step} />
            ))}
          </ol>
        </Card>

        <Card title="About this run">
          <dl className="facts rn-facts">
            <div>
              <dt>Agent</dt>
              <dd>{agent ? <Link to={`/agents/${agent.id}`}>{agent.name}</Link> : agentName}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd>{when(run.startedAt)}</dd>
            </div>
            <div>
              <dt>Took</dt>
              <dd>{duration(run.durationSec)}</dd>
            </div>
            <div>
              <dt>Actions</dt>
              <dd>{run.actions}</dd>
            </div>
            <div>
              <dt>Cost</dt>
              <dd>{usd(run.costUsd)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  )
}

function Step({ step }: { step: RunStep }) {
  return (
    <li className={`ts ts-${step.kind}`}>
      <span className="ts-ic">
        <Icon name={step.kind} size={15} />
      </span>
      <div className="ts-b">
        <div className="ts-hd">
          <span className="ts-ty">{KIND_LABEL[step.kind]}</span>
          <span className="ts-t">
            {step.durationSec === null ? 'Still open' : duration(step.durationSec)}
          </span>
        </div>
        <p className={`ts-n${isCall(step.name) ? ' mono' : ''}`}>{step.name}</p>
        <p className="ts-out">{step.output.split('\n')[0]}</p>
        <details className="ts-io">
          <summary>
            <Icon name="chevron" size={14} />
            Input and output
          </summary>
          <div className="ts-pre">
            <h3>Input</h3>
            <pre>{step.input}</pre>
            <h3>Output</h3>
            <pre>{step.output}</pre>
          </div>
        </details>
      </div>
    </li>
  )
}

/** Back to the list the reader came from, with its filters. */
function BackLink() {
  const { state } = useLocation() as { state: { back?: string } | null }
  const to = state?.back?.startsWith('/runs') ? state.back : '/runs'
  return (
    <Link className="back back-on" to={to}>
      <Icon name="back" size={16} />
      All runs
    </Link>
  )
}
