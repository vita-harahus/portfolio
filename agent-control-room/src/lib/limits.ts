/** Daily spend limit per agent, in whole US dollars. Above it, new runs wait for a person. */
export const DAILY_LIMIT = { min: 1, max: 100 } as const

/** A month is counted as 30 days, the same as the prototype's helper line. */
export const monthlyFromDaily = (usdPerDay: number) => usdPerDay * 30

/** Null when the value can be saved, otherwise the reason it can't. */
export function dailyLimitError(value: number): string | null {
  if (!Number.isFinite(value)) return 'Enter a number of dollars.'
  if (!Number.isInteger(value)) return 'Use whole dollars.'
  if (value < DAILY_LIMIT.min || value > DAILY_LIMIT.max)
    return `Choose between $${DAILY_LIMIT.min} and $${DAILY_LIMIT.max} a day.`
  return null
}
