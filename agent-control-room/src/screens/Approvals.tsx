import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { Tag } from '../components/Tag'
import { useToast } from '../components/Toast'
import { RISK_LABEL, plural, waited } from '../lib/format'
import { useStore, waitingOf } from '../lib/store'
import type { Agent, Approval, Decision } from '../lib/types'
import { ApprovalDetail } from './ApprovalDetail'

type Filter = 'all' | 'high' | 'money' | 'new'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High risk' },
  { id: 'money', label: 'Money' },
  { id: 'new', label: 'New contacts' },
]

const matches = (item: Approval, filter: Filter) =>
  filter === 'all' || (filter === 'high' ? item.risk === 3 : item.categories.includes(filter))

const NARROW = '(max-width: 1000px)'

export function Approvals() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { agents, approvals, status, error, reload, decide, undo } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const headingRef = useRef<HTMLHeadingElement>(null)

  const waiting = waitingOf(approvals)
  const shown = waiting.filter((item) => matches(item, filter))
  const selected = id ? approvals.find((item) => item.id === id) : shown[0]
  const agentOf = (item: Approval): Agent | undefined =>
    agents.find((agent) => agent.id === item.agentId)

  // On narrow screens the detail covers the list, so Escape goes back to it.
  useEffect(() => {
    if (!id) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (!window.matchMedia(NARROW).matches) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select')) return
      void navigate('/approvals')
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [id, navigate])

  const onDecide = async (item: Approval, decision: Decision, note?: string) => {
    await decide(item.id, decision, note)
    const rest = shown.filter((other) => other.id !== item.id)
    const next = rest[0]
    void navigate(next ? `/approvals/${next.id}` : '/approvals', { replace: true })
    toast({
      message: `${decision === 'approved' ? 'Approved' : 'Rejected'}: ${item.shortTitle}`,
      action: {
        label: 'Undo',
        run: () => {
          void undo(item.id).then(() => {
            void navigate(`/approvals/${item.id}`, { replace: true })
          })
        },
      },
    })
    headingRef.current?.focus({ preventScroll: true })
  }

  if (status === 'error') {
    return (
      <Card className="state" title="Couldn’t load approvals">
        <p className="muted">{error}</p>
        <div className="cta">
          <Button variant="primary" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      </Card>
    )
  }

  const loading = status === 'loading' && approvals.length === 0

  return (
    <div className="view">
      <section className="hero sm">
        <div className="crumb">Approvals · {loading ? '…' : `${waiting.length} waiting`}</div>
        <h1 ref={headingRef} tabIndex={-1}>
          Inbox
        </h1>
        <p className="lede">
          Everything your agents stopped to ask about. Read it, then approve or reject.
        </p>
      </section>

      {loading ? (
        <Card className="state">
          <div aria-busy="true">
            <div className="sk" />
            <div className="sk sk-80" />
            <p className="muted">Loading approvals…</p>
          </div>
        </Card>
      ) : waiting.length === 0 && !selected ? (
        <Card className="state" title="Inbox zero.">
          <p className="muted">
            Agents keep working inside your rules. New requests appear here and on Today.
          </p>
          <div className="cta">
            <Link className="btn" to="/">
              Back to Today
            </Link>
          </div>
        </Card>
      ) : (
        <div className={`ib${id ? ' ib-open' : ''}`}>
          <section className="card g ib-ls" aria-labelledby="ib-ls-h">
            <h2 className="sr-only" id="ib-ls-h">
              Waiting approvals
            </h2>
            <div className="seg" role="group" aria-label="Filter approvals">
              {FILTERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={filter === option.id}
                  onClick={() => {
                    setFilter(option.id)
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <div className="ib-none">
                <p className="muted">Nothing waits under this filter.</p>
                <Button
                  size="sm"
                  onClick={() => {
                    setFilter('all')
                  }}
                >
                  Show everything
                </Button>
              </div>
            ) : (
              <ul className="rows ib-ul">
                {shown.map((item) => {
                  const agent = agentOf(item)
                  return (
                    <li key={item.id}>
                      <Link
                        className="row"
                        to={`/approvals/${item.id}`}
                        aria-current={selected?.id === item.id ? 'true' : undefined}
                      >
                        <Avatar initials={agent?.code ?? '?'} label={agent?.name ?? 'Agent'} />
                        <span className="row-b">
                          <span className="t">{item.shortTitle}</span>
                          <span className="s">
                            {agent?.name ?? 'Agent'} · {item.reason}
                          </span>
                        </span>
                        <span className="row-m">
                          <Tag
                            tone={item.risk === 3 ? 'accent' : item.risk === 2 ? 'soft' : 'neutral'}
                          >
                            {RISK_LABEL[item.risk]}
                          </Tag>
                          <span className="muted">{waited(item.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="muted ib-sum">{plural(shown.length, 'request')} shown</p>
          </section>

          <div className="ib-pv">
            <Link className="back" to="/approvals">
              <Icon name="back" size={16} />
              All approvals
            </Link>
            {selected ? (
              <ApprovalDetail
                key={selected.id}
                approval={selected}
                agent={agentOf(selected)}
                onDecide={onDecide}
                onUndo={(item) =>
                  void undo(item.id).then(() => {
                    toast({ message: `Back in the inbox: ${item.shortTitle}` })
                  })
                }
              />
            ) : (
              <Card className="state" title="Not found">
                <p className="muted">This approval doesn’t exist in this workspace.</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
