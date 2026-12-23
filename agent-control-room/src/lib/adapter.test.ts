import { describe, expect, it } from 'vitest'
import { createAdapter, hasSupabase } from './adapter'
import { createSupabaseClient } from './supabase'

describe('adapter selection', () => {
  it('falls back to the demo adapter when Supabase is not configured', async () => {
    expect(hasSupabase({})).toBe(false)
    expect(
      hasSupabase({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: ' ' }),
    ).toBe(false)
    expect(createSupabaseClient({ VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' })).toBeNull()
    expect((await createAdapter({})).mode).toBe('demo')
  })

  it('uses Supabase when both variables are set', async () => {
    const env = {
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    }
    expect(hasSupabase(env)).toBe(true)
    expect((await createAdapter(env)).mode).toBe('supabase')
  })
})
