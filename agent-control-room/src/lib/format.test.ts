import { describe, expect, it } from 'vitest'
import { duration, needsYouLine, waited, when } from './format'

describe('format', () => {
  it('writes the hero line in words', () => {
    expect(needsYouLine(0)).toBe('Nothing needs you.')
    expect(needsYouLine(1)).toBe('One thing needs you.')
    expect(needsYouLine(7)).toBe('Seven things need you.')
    expect(needsYouLine(12)).toBe('12 things need you.')
  })

  it('shows compact wait times', () => {
    const now = Date.parse('2026-12-16T12:00:00Z')
    const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
    expect(waited(ago(12), now)).toBe('12 min')
    expect(waited(ago(130), now)).toBe('2h 10m')
    expect(waited(ago(120), now)).toBe('2h')
    expect(waited(ago(1560), now)).toBe('1d 2h')
  })

  it('writes run times and durations', () => {
    const now = new Date(2026, 11, 16, 10, 5).getTime()
    expect(when(new Date(2026, 11, 16, 9, 4).toISOString(), now)).toBe('Today, 09:04')
    expect(when(new Date(2026, 11, 15, 14, 10).toISOString(), now)).toBe('Yesterday, 14:10')
    expect(when(new Date(2026, 11, 8, 9, 0).toISOString(), now)).toBe('Dec 8, 09:00')
    expect(duration(0.9)).toBe('0.9 s')
    expect(duration(42.4)).toBe('42 s')
    expect(duration(119.6)).toBe('2 min')
    expect(duration(242)).toBe('4 min 2 s')
  })
})
