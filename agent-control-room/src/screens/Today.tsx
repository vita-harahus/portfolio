import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Button, buttonClass } from '../components/Button'
import { Card } from '../components/Card'
import { Tag } from '../components/Tag'
import { agentViews } from '../lib/agents'
import { needsYouLine, plural, usd } from '../lib/format'
import { useStore, waitingOf } from '../lib/store'

const SHOWN = 3

export function Today() {
  const { agents, approvals, stats, status, error, reload } = useStore()

  if (status === 'error') {
    return (
      <Card className="state" title="Couldn’t load today">
        <p className="muted">{error}</p>
        <div className="cta">
          <Button variant="primary" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      </Card>
    )
  }

  if (!stats) {
    return (
      <div className="view" aria-busy="true">
        <h1 className="sr-only">Today</h1>
        <div className="hero">
          <div className="sk sk-h" />
          <div className="sk" />
        </div>
        <p className="muted">Loading today…</p>
      </div>
    )
  }

  const waiting = waitingOf(approvals)
  const views = agentViews(agents, waiting)
  const byId = new Map(views.map((view) => [view.agent.id, view]))
  const total = stats.handledByRules + stats.approvedByPeople + stats.waiting
  const alone = total ? Math.round((stats.handledByRules / total) * 100) : 0
  const underCap = stats.spendUsd <= stats.dailyCapUsd

  return (
    <div className="view">
      <section className="hero">
        <h1>Calm skies. {needsYouLine(waiting.length)}</h1>
        <p className="lede">
          Your agents handled {stats.handledByRules} actions on their own today.{' '}
          {waiting.length
            ? `${plural(waiting.length, 'request')} ${waiting.length === 1 ? 'is' : 'are'} waiting for a person.`
            : 'Nothing is waiting for a person.'}
        </p>
      </section>

      <section className="stats" aria-label="Today in numbers">
        <Stat label="Actions today" value={String(total)} detail={`${alone}% ran without you`} />
        <Stat
          label="Handled by rules"
          value={String(stats.handledByRules)}
          detail="Finished inside your rules"
        />
        <Stat
          label="Approved by people"
          value={String(stats.approvedByPeople)}
          detail={`${stats.waiting} still waiting`}
        />
        <Stat
          label="Spend today"
          value={usd(stats.spendUsd)}
          detail={`${underCap ? 'Under' : 'Over'} the ${usd(stats.dailyCapUsd, 0)} daily cap`}
        />
      </section>

      <div className="grid">
        <Card
          title={
            <>
              Needs you
              {waiting.length > 0 && (
                <>
                  {' '}
                  <b className="count">{waiting.length}</b>
                </>
              )}
            </>
          }
          meta="Oldest first"
        >
          {waiting.length === 0 ? (
            <p className="muted empty">
              Nothing waits for you. Agents keep working inside your rules.
            </p>
          ) : (
            <ul className="rows">
              {waiting.slice(0, SHOWN).map((item) => {
                const view = byId.get(item.agentId)
                return (
                  <li key={item.id}>
                    <Link className="row" to={`/approvals/${item.id}`}>
                      <Avatar
                        initials={view?.agent.code ?? '?'}
                        label={view?.agent.name ?? 'Agent'}
                      />
                      <span className="row-b">
                        <span className="t">{item.title}</span>
                        <span className="s">
                          {view?.agent.name ?? 'Agent'} · {item.reason}
                        </span>
                      </span>
                      <Tag tone={item.risk === 3 ? 'accent' : 'neutral'}>Review</Tag>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {waiting.length > SHOWN && (
            <Link className={buttonClass('secondary', 'sm', 'more')} to="/approvals">
              See all {waiting.length} in Approvals
            </Link>
          )}
        </Card>

        <Card title="Agents" meta="Last hour">
          <ul className="rows">
            {views.map((view) => (
              <li key={view.agent.id}>
                <Link
                  className={`row${view.state === 'paused' ? ' is-paused' : ''}`}
                  to={`/agents/${view.agent.id}`}
                >
                  <Avatar initials={view.agent.code} state={view.state} label={view.agent.name} />
                  <span className="row-b">
                    <span className="t">{view.agent.name}</span>
                    <span className="s">{view.line}</span>
                  </span>
                  {view.state === 'waiting' && view.waiting > 0 && <Tag tone="accent">Waiting</Tag>}
                  {view.state === 'error' && <Tag tone="soft">Check</Tag>}
                  {view.state === 'paused' && <Tag>Paused</Tag>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="st g">
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      <div className="d">{detail}</div>
    </div>
  )
}
