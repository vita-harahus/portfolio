import { useId, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Tag } from '../components/Tag'
import { RISK_LABEL, clock } from '../lib/format'
import type { Agent, Approval, Decision } from '../lib/types'

const THRESHOLD = 80

interface Props {
  approval: Approval
  agent: Agent | undefined
  onDecide: (approval: Approval, decision: Decision, note?: string) => Promise<void>
  onUndo: (approval: Approval) => void
}

export function ApprovalDetail({ approval, agent, onDecide, onUndo }: Props) {
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState<Decision | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const ids = useId()
  const headingId = `${ids}-h`
  const noteId = `${ids}-note`
  const noteErrId = `${ids}-note-err`

  const run = async (decision: Decision) => {
    if (decision === 'rejected' && !note.trim()) {
      setNoteError('Add a short note so the agent knows what to change.')
      noteRef.current?.focus()
      return
    }
    setBusy(decision)
    setFailure(null)
    try {
      await onDecide(approval, decision, note)
    } catch (reason) {
      setFailure(
        reason instanceof Error ? reason.message : 'Something went wrong. Nothing was sent.',
      )
      setBusy(null)
    }
  }

  const agentName = agent?.name ?? 'Agent'

  if (approval.status !== 'waiting') {
    const verb = approval.status === 'approved' ? 'Approved' : 'Rejected'
    return (
      <section className="card g detail" aria-labelledby={headingId}>
        <div className="crumb">{agentName}</div>
        <h2 id={headingId} className="detail-h">
          {approval.title}
        </h2>
        <p className="muted">
          {verb}
          {approval.decidedAt ? ` at ${clock(approval.decidedAt)}` : ''}.
          {approval.note ? ` Note: ${approval.note}` : ''}
        </p>
        <div className="cta">
          <Button
            onClick={() => {
              onUndo(approval)
            }}
          >
            Undo
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="card g detail" aria-labelledby={headingId}>
      <div className="crumb">
        {agentName} · {approval.reason}
      </div>
      <h2 id={headingId} className="detail-h">
        {approval.title}
      </h2>
      <div className="detail-tags">
        <Tag tone={approval.risk === 3 ? 'accent' : approval.risk === 2 ? 'soft' : 'neutral'}>
          {RISK_LABEL[approval.risk]}
        </Tag>
      </div>
      <p className="want">{approval.request}</p>

      {approval.kind === 'draft' ? (
        <div className="block">
          <h3>{approval.label}</h3>
          <div className="mail">{approval.body}</div>
        </div>
      ) : (
        <div className="block">
          <h3>What changes</h3>
          <div className="diff" aria-label="Before and after">
            <p className="del">
              <span className="sr-only">Before: </span>
              {approval.from}
            </p>
            <p className="add">
              <span className="sr-only">After: </span>
              {approval.to}
            </p>
          </div>
        </div>
      )}

      <dl className="facts">
        <div>
          <dt>Rule</dt>
          <dd>
            {approval.ruleLocked && <Icon name="lock" size={14} />}
            {approval.rule}
            {approval.ruleLocked && <span className="sr-only"> (locked workspace rule)</span>}
          </dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd>
            <span className="conf">{approval.confidence}%</span>
            <span
              className="meter"
              role="img"
              aria-label={`${approval.confidence}% confidence, threshold ${THRESHOLD}%`}
            >
              <i style={{ width: `${approval.confidence}%` }} />
              <s style={{ left: `${THRESHOLD}%` }} />
            </span>
          </dd>
        </div>
      </dl>

      <div className="fld">
        <label htmlFor={noteId}>Note for the agent</label>
        <textarea
          id={noteId}
          ref={noteRef}
          className="inp"
          rows={2}
          placeholder="Optional to approve, needed to reject"
          value={note}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? noteErrId : undefined}
          onChange={(event) => {
            setNote(event.target.value)
            if (noteError) setNoteError(null)
          }}
        />
      </div>
      {noteError && (
        <p className="errt" id={noteErrId} role="alert">
          {noteError}
        </p>
      )}
      {failure && (
        <p className="errt" role="alert">
          {failure}
        </p>
      )}
      <div className="cta">
        <Button
          variant="primary"
          busy={busy === 'approved'}
          disabled={busy !== null}
          onClick={() => void run('approved')}
        >
          Approve
        </Button>
        <Button
          busy={busy === 'rejected'}
          disabled={busy !== null}
          onClick={() => void run('rejected')}
        >
          Reject
        </Button>
      </div>
      <p className="note">You can undo a decision for a few seconds after you make it.</p>
    </section>
  )
}
