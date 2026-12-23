import { plural } from './format'
import type { Agent, AgentState, Approval } from './types'

export interface AgentView {
  agent: Agent
  state: AgentState
  line: string
  waiting: number
}

export const STATE_LABEL: Record<AgentState, string> = {
  working: 'Working',
  waiting: 'Waiting for you',
  error: 'Needs a fix',
  paused: 'Paused',
}

/**
 * What to show for an agent. Paused wins over everything, because nothing runs.
 * An agent with a waiting approval shows as waiting, unless it is broken.
 */
export function agentView(agent: Agent, waiting: Approval[]): AgentView {
  const count = waiting.filter((item) => item.agentId === agent.id).length
  if (agent.pausedAt) {
    return {
      agent,
      state: 'paused',
      line: 'Paused · nothing runs until you resume it',
      waiting: count,
    }
  }
  const state: AgentState = agent.state === 'working' && count > 0 ? 'waiting' : agent.state
  let line: string
  if (state === 'error') line = agent.note ?? 'Needs a fix'
  else if (count > 0) line = `Waiting for you · ${plural(count, 'item')}`
  else line = agent.note ?? `Running · ${plural(agent.actionsLastHour, 'action')}`
  return { agent, state, line, waiting: count }
}

export const agentViews = (agents: Agent[], waiting: Approval[]): AgentView[] =>
  agents.map((agent) => agentView(agent, waiting))

/** Tag tone for a state: waiting asks for you, a fix is soft, the rest stay quiet. */
export const stateTone = (state: AgentState) =>
  state === 'waiting' ? 'accent' : state === 'error' ? 'soft' : 'neutral'

/** Share of the daily limit spent today, 0–100. */
export const limitShare = (agent: Agent) =>
  agent.dailyLimitUsd > 0
    ? Math.min(100, Math.round((agent.spendTodayUsd / agent.dailyLimitUsd) * 100))
    : 100
