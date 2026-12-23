import type { Risk } from './types'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** "Three things need you." Numbers above ten stay as digits. */
export function needsYouLine(count: number): string {
  if (count === 0) return 'Nothing needs you.'
  const word = WORDS[count] ?? String(count)
  return `${word} ${count === 1 ? 'thing needs' : 'things need'} you.`
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

/** Compact wait time: "12 min", "2h 10m", "1d 2h". */
export function waited(fromIso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(fromIso)) / 60_000))
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) {
    const rest = minutes % 60
    return `${Math.floor(minutes / 60)}h${rest ? ` ${rest}m` : ''}`
  }
  const hours = Math.floor((minutes % 1440) / 60)
  return `${Math.floor(minutes / 1440)}d${hours ? ` ${hours}h` : ''}`
}

export const RISK_LABEL: Record<Risk, string> = { 1: 'Low risk', 2: 'Medium risk', 3: 'High risk' }

export const usd = (value: number, digits = 2) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)

export const clock = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

const DAY_MS = 86_400_000
const startOfDay = (time: number) => {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/** "Today, 09:04", "Yesterday, 14:10" or "Dec 14, 09:00", in the reader's time zone. */
export function when(iso: string, now = Date.now()): string {
  const time = Date.parse(iso)
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS)
  const day =
    days === 0
      ? 'Today'
      : days === 1
        ? 'Yesterday'
        : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(time)
  return `${day}, ${clock(iso)}`
}

/** "0.9 s", "42 s", "4 min 2 s". */
export function duration(seconds: number): string {
  if (seconds < 9.95) return `${seconds.toFixed(1)} s`
  const whole = Math.round(seconds)
  if (whole < 60) return `${whole} s`
  const rest = whole % 60
  return `${Math.floor(whole / 60)} min${rest ? ` ${rest} s` : ''}`
}
