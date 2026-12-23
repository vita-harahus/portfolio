import { STATE_LABEL } from '../lib/agents'
import type { AgentState } from '../lib/types'

interface AvatarProps {
  initials: string
  /** Agents show their state; people leave it out. */
  state?: AgentState
  /** Accessible name, e.g. "Support Agent". */
  label: string
  size?: 'md' | 'lg'
}

export function Avatar({ initials, state, label, size = 'md' }: AvatarProps) {
  const name = state ? `${label}: ${STATE_LABEL[state]}` : label
  return (
    <span
      className={['av', state && `av-${state}`, size === 'lg' && 'av-lg'].filter(Boolean).join(' ')}
      role="img"
      aria-label={name}
    >
      <b aria-hidden="true">{initials}</b>
      {state === 'working' && (
        <i className="av-eq" aria-hidden="true">
          <s />
          <s />
          <s />
        </i>
      )}
      {state === 'error' && (
        <i className="av-bd" aria-hidden="true">
          !
        </i>
      )}
    </span>
  )
}
