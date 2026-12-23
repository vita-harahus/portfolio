import { useId, useState, type SyntheticEvent } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { usd } from '../lib/format'
import { DAILY_LIMIT, dailyLimitError, monthlyFromDaily } from '../lib/limits'
import type { Agent } from '../lib/types'

interface Props {
  agent: Agent
  onSave: (usdPerDay: number) => Promise<void>
}

/** Daily spend limit for one agent: USD per day, with the monthly figure as a helper. */
export function DailyLimit({ agent, onSave }: Props) {
  const saved = agent.dailyLimitUsd
  const [text, setText] = useState(String(saved))
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ids = useId()
  const inputId = `${ids}-in`
  const helpId = `${ids}-help`
  const sumId = `${ids}-sum`
  const errId = `${ids}-err`

  const value = text.trim() === '' ? Number.NaN : Number(text)
  const valid = dailyLimitError(value) === null
  const changed = valid && value !== saved

  const step = (by: number) => {
    const base = Number.isFinite(value) ? Math.round(value) : saved
    const next = Math.min(DAILY_LIMIT.max, Math.max(DAILY_LIMIT.min, base + by))
    setText(String(next))
    setProblem(null)
  }

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault()
    const reason = dailyLimitError(value)
    if (reason) {
      setProblem(reason)
      document.getElementById(inputId)?.focus()
      return
    }
    if (!changed) return
    setBusy(true)
    try {
      await onSave(value)
    } catch (failure) {
      setProblem(failure instanceof Error ? failure.message : 'The limit wasn’t saved.')
      setBusy(false)
    }
  }

  return (
    <form className="lim" noValidate onSubmit={(event) => void submit(event)}>
      <label className="lim-l" htmlFor={inputId}>
        Daily limit, USD per day
      </label>
      <div className="lim-row">
        <div className="num">
          <button
            type="button"
            aria-label="Decrease daily limit"
            aria-controls={inputId}
            disabled={valid && value <= DAILY_LIMIT.min}
            onClick={() => {
              step(-1)
            }}
          >
            <Icon name="minus" size={16} />
          </button>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={DAILY_LIMIT.min}
            max={DAILY_LIMIT.max}
            step={1}
            value={text}
            aria-invalid={problem ? true : undefined}
            aria-describedby={[helpId, changed ? sumId : null, problem ? errId : null]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => {
              setText(event.target.value)
              setProblem(null)
            }}
          />
          <button
            type="button"
            aria-label="Increase daily limit"
            aria-controls={inputId}
            disabled={valid && value >= DAILY_LIMIT.max}
            onClick={() => {
              step(1)
            }}
          >
            <Icon name="plus" size={16} />
          </button>
        </div>
        <p className="lim-help" id={helpId}>
          {valid ? `about ${usd(monthlyFromDaily(value), 0)} per month` : 'USD per day'}
        </p>
      </div>
      <p className="lim-sum" id={sumId} aria-live="polite">
        {changed && (
          <>
            New limit: <b>{usd(value, 0)} per day</b> for {agent.name}, about{' '}
            {usd(monthlyFromDaily(value), 0)} per month (now {usd(saved, 0)}). Above it, new runs
            wait for you.
          </>
        )}
      </p>
      {problem && (
        <p className="errt" id={errId} role="alert">
          {problem}
        </p>
      )}
      <div className="cta">
        <Button type="submit" variant="primary" busy={busy} disabled={!changed && valid}>
          Save limit
        </Button>
        {changed && (
          <Button
            onClick={() => {
              setText(String(saved))
              setProblem(null)
            }}
          >
            Discard
          </Button>
        )}
      </div>
    </form>
  )
}
