import { createDemoAdapter } from './demo'
import type { SupabaseEnv } from './supabase'
import type { DataAdapter } from './types'

export const hasSupabase = (env: SupabaseEnv) =>
  Boolean(env.VITE_SUPABASE_URL?.trim() && env.VITE_SUPABASE_ANON_KEY?.trim())

/**
 * Picks the back end. Supabase code is loaded only when it is configured,
 * so the demo build stays small.
 */
export async function createAdapter(env: SupabaseEnv = import.meta.env): Promise<DataAdapter> {
  if (hasSupabase(env)) {
    const { createSupabaseAdapter, createSupabaseClient } = await import('./supabase')
    const client = createSupabaseClient(env)
    if (client) return createSupabaseAdapter(client)
  }
  return createDemoAdapter({ delayMs: 250 })
}
