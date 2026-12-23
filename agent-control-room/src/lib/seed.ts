import type { Agent, Approval, Member, Workspace } from './types'

// Synthetic demo data. Mirrors supabase/seed.sql; every name and address is made up.

export const minutesAgo = (now: number, minutes: number) =>
  new Date(now - minutes * 60_000).toISOString()

export const WORKSPACE: Workspace = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Northwind Studio',
  dailyCapUsd: 25,
  monthlyCapUsd: 500,
}

export const OWNER: Member = {
  userId: '00000000-0000-4000-8000-0000000000f1',
  name: 'Alex Morgan',
  email: 'alex@northwind.example',
  role: 'owner',
}

export const agentId = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`

export function seedAgents(): Agent[] {
  const common = { pausedAt: null, note: null }
  return [
    {
      ...common,
      id: agentId(1),
      code: 'SA',
      name: 'Support Agent',
      summary: 'Answers customer emails and drafts refunds for approval',
      state: 'working',
      actionsLastHour: 18,
      actionsToday: 34,
      spendTodayUsd: 3.1,
      dailyLimitUsd: 6,
      monthlyBudgetUsd: 80,
      monthSpendUsd: 41,
    },
    {
      ...common,
      id: agentId(2),
      code: 'LQ',
      name: 'Lead Qualifier',
      summary: 'Scores new leads and books discovery calls',
      state: 'working',
      actionsLastHour: 41,
      actionsToday: 41,
      spendTodayUsd: 2.85,
      dailyLimitUsd: 5,
      monthlyBudgetUsd: 90,
      monthSpendUsd: 52,
    },
    {
      ...common,
      id: agentId(3),
      code: 'CA',
      name: 'Content Agent',
      summary: 'Drafts posts and newsletters',
      state: 'working',
      note: 'Spend above normal',
      actionsLastHour: 9,
      actionsToday: 12,
      spendTodayUsd: 6.4,
      dailyLimitUsd: 8,
      monthlyBudgetUsd: 120,
      monthSpendUsd: 96,
    },
    {
      ...common,
      id: agentId(4),
      code: 'RA',
      name: 'Reporting Agent',
      summary: 'Writes weekly client reports from your data',
      state: 'error',
      note: 'Sync failed · 1 warning',
      actionsLastHour: 0,
      actionsToday: 6,
      spendTodayUsd: 0.38,
      dailyLimitUsd: 3,
      monthlyBudgetUsd: 60,
      monthSpendUsd: 23,
    },
    {
      ...common,
      id: agentId(5),
      code: 'IC',
      name: 'Invoice Chaser',
      summary: 'Sends polite reminders about unpaid invoices',
      state: 'working',
      actionsLastHour: 12,
      actionsToday: 32,
      spendTodayUsd: 1.47,
      dailyLimitUsd: 3,
      monthlyBudgetUsd: 40,
      monthSpendUsd: 18,
    },
  ]
}

const approvalId = (n: number) => `00000000-0000-4000-8000-0000000000b${n}`

const base = {
  status: 'waiting',
  decidedAt: null,
  note: null,
} as const

export function seedApprovals(now: number): Approval[] {
  return [
    {
      ...base,
      id: approvalId(1),
      agentId: agentId(1),
      kind: 'draft',
      title: 'Reply to Nova Bakery about a damaged cake',
      shortTitle: 'Nova Bakery reply',
      reason: 'Promises money',
      risk: 2,
      categories: ['money'],
      request:
        'Send a reply to elena@novabakery.example that apologises for the damaged cake and promises a full refund.',
      rule: 'Never promise money without a person',
      ruleLocked: true,
      label: 'Draft email',
      body: 'Hi Elena, we’re so sorry the cake arrived damaged. We will refund the full cost of your order within 3 days. If it suits you, we can deliver a new cake tomorrow before 12:00 instead.',
      confidence: 62,
      createdAt: minutesAgo(now, 130),
    },
    {
      ...base,
      id: approvalId(2),
      agentId: agentId(4),
      kind: 'change',
      title: 'Reconnect HubSpot (demo) and rerun the Lumen report',
      shortTitle: 'HubSpot reconnect',
      reason: 'Failed sync',
      risk: 1,
      categories: [],
      request:
        'Use the token Katya renewed, sync HubSpot (demo) again and rerun the weekly report for client Lumen with fresh numbers.',
      rule: 'Reconnecting an app needs a person',
      ruleLocked: false,
      from: 'HubSpot (demo): token expired December 14',
      to: 'HubSpot (demo): new token from Katya, report rerun',
      confidence: 88,
      createdAt: minutesAgo(now, 1560),
    },
    {
      ...base,
      id: approvalId(3),
      agentId: agentId(3),
      kind: 'change',
      title: 'Raise the monthly budget from $120 to $150',
      shortTitle: 'Budget raise',
      reason: 'Above budget',
      risk: 2,
      categories: ['money'],
      request:
        'Raise its monthly AI budget so it can finish the December newsletter series. Workspace spend would be $340 of $500.',
      rule: 'Budget changes need the owner',
      ruleLocked: false,
      from: '$120 monthly budget',
      to: '$150 monthly budget',
      confidence: 74,
      createdAt: minutesAgo(now, 45),
    },
    {
      ...base,
      id: approvalId(4),
      agentId: agentId(3),
      kind: 'draft',
      title: 'Publish a LinkedIn post: five lessons from our rebrand',
      shortTitle: 'LinkedIn post',
      reason: 'Public post',
      risk: 3,
      categories: [],
      request: 'Publish this post on the Northwind Studio LinkedIn page today at 17:00.',
      rule: 'Never publish on behalf of the company',
      ruleLocked: true,
      label: 'Draft post',
      body: 'Six weeks, one new name, five lessons. Start with words, not the logo. Show clients early. Keep one owner per decision. Ship the site before it feels done. Say thank you, loudly.',
      confidence: 81,
      createdAt: minutesAgo(now, 200),
    },
    {
      ...base,
      id: approvalId(5),
      agentId: agentId(5),
      kind: 'draft',
      title: 'Third reminder to Lumen about invoice #1042',
      shortTitle: 'Lumen reminder #3',
      reason: 'Over the reminder limit',
      risk: 3,
      categories: ['money'],
      request:
        'Send a third payment reminder to accounts@lumen.example. Your limit is 2 reminders per client a month.',
      rule: 'No more than 2 reminders per client per month',
      ruleLocked: false,
      label: 'Draft email',
      body: 'Hi Lumen team, a third reminder that invoice #1042 for $2,400 was due on December 1. Could you confirm a payment date this week?',
      confidence: 77,
      createdAt: minutesAgo(now, 300),
    },
    {
      ...base,
      id: approvalId(6),
      agentId: agentId(2),
      kind: 'draft',
      title: 'First email to Jonas at Fernway, a new lead',
      shortTitle: 'Email to Jonas',
      reason: 'New contact',
      risk: 2,
      categories: ['new'],
      request:
        'Send a first email to jonas@fernway.example, who downloaded the pricing guide yesterday.',
      rule: 'First email to a new contact needs a person',
      ruleLocked: false,
      label: 'Draft email',
      body: 'Hi Jonas, thanks for downloading our pricing guide. Would a 20-minute call next week help you compare options for Fernway’s new site?',
      confidence: 70,
      createdAt: minutesAgo(now, 25),
    },
    {
      ...base,
      id: approvalId(7),
      agentId: agentId(2),
      kind: 'draft',
      title: 'Book a call with Fernway on Friday at 19:30',
      shortTitle: 'Friday call',
      reason: 'Outside working hours',
      risk: 1,
      categories: ['new'],
      request:
        'Book a 30-minute discovery call with Jonas at Fernway. The only slot that suits him is after your working hours.',
      rule: 'Meetings only between 09:00 and 18:00',
      ruleLocked: false,
      label: 'Invite',
      body: 'Discovery call · Northwind Studio and Fernway\nFriday, 19:30–20:00\nVideo link added when Jonas accepts.',
      confidence: 83,
      createdAt: minutesAgo(now, 12),
    },
  ]
}

/** Today's totals that are not stored as single rows in the demo. */
export const DEMO_TODAY = { handledByRules: 119, approvedByPeople: 6, spendUsd: 14.2 }
