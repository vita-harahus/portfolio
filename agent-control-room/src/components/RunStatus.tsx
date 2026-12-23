import type { RunStatus as Status } from '../lib/types'
import { Icon, type IconName } from './Icon'

const LOOK: Record<Status, { label: string; icon: IconName }> = {
  succeeded: { label: 'Succeeded', icon: 'check' },
  warning: { label: 'Done with warning', icon: 'alert' },
  failed: { label: 'Failed', icon: 'x' },
}

export const runStatusLabel = (status: Status) => LOOK[status].label

/** Status with an icon and a word, so it never depends on colour alone. */
export function RunStatus({ status }: { status: Status }) {
  const look = LOOK[status]
  return (
    <span className={`rs rs-${status}`}>
      <Icon name={look.icon} size={12} />
      {look.label}
    </span>
  )
}
