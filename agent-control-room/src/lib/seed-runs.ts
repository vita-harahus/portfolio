import { agentId, minutesAgo } from './seed'
import type { Run, RunStatus, RunStep, StepKind } from './types'

// Synthetic run history with step traces. Mirrors the runs in supabase/seed.sql.
// Today's runs add up to each agent's actions and spend today, and to the totals on Today.

const runId = (n: number) => `00000000-0000-4000-8000-000000000c${String(n).padStart(2, '0')}`

type Step = [kind: StepKind, name: string, share: number, input: string, output: string]

/** Spreads a run's duration over its steps by share, at least 0.1 s each. */
const trace = (total: number, steps: Step[]): RunStep[] =>
  steps.map(([kind, name, share, input, output]) => ({
    kind,
    name,
    durationSec: Math.max(0.1, Math.round(total * share * 10) / 10),
    input,
    output,
  }))

const SUPPORT: Step[] = [
  [
    'read',
    'gmail.messages.list',
    0.08,
    '{"label":"INBOX","newer_than":"1d"}',
    '200 OK · 23 messages',
  ],
  [
    'think',
    'Sort new emails',
    0.12,
    '23 emails, sorted by topic and urgency',
    '14 delivery questions · 6 invoices · 3 complaints',
  ],
  [
    'write',
    'Draft replies',
    0.6,
    'Reply style: friendly, short, sign as Northwind Studio',
    'Drafts ready for every email',
  ],
  ['tool', 'gmail.drafts.create', 0.2, '{"send":"per rules"}', '201 Created'],
]

const LEADS: Step[] = [
  [
    'read',
    'forms.submissions.list',
    0.1,
    '{"form":"pricing-guide","since":"last run"}',
    '200 OK · new submissions found',
  ],
  [
    'think',
    'Score leads',
    0.5,
    'Scoring model: budget, timeline, fit with services',
    'Scores ready, 4 leads above 70',
  ],
  [
    'tool',
    'gcal.freebusy.query',
    0.15,
    '{"calendar":"alex@northwind.example","days":7}',
    '200 OK · 9 free slots',
  ],
  [
    'tool',
    'slack.chat.postMessage',
    0.25,
    '{"channel":"#leads","text":"New qualified leads"}',
    '200 OK · posted',
  ],
]

const SEND_APPROVED: Step[] = [
  [
    'read',
    'approvals.list',
    0.1,
    '{"status":"approved","sent":false}',
    '200 OK · 6 approved replies',
  ],
  [
    'tool',
    'gmail.messages.send',
    0.7,
    '{"count":6,"from":"support@northwind.example"}',
    '200 OK · 6 sent',
  ],
  [
    'tool',
    'slack.chat.postMessage',
    0.2,
    '{"channel":"#ops","text":"6 approved replies sent"}',
    '200 OK · posted',
  ],
]

const BOOKING: Step[] = [
  [
    'read',
    'gcal.freebusy.query',
    0.2,
    '{"calendar":"alex@northwind.example","days":7}',
    '200 OK · 9 free slots',
  ],
  [
    'think',
    'Pick a slot inside working hours',
    0.3,
    'Rule: meetings only between 09:00 and 18:00',
    'Thursday 11:00 suits both sides',
  ],
  [
    'tool',
    'gcal.events.insert',
    0.3,
    '{"title":"Discovery call · Brightline Co.","minutes":30}',
    '200 OK · invite sent',
  ],
  [
    'tool',
    'slack.chat.postMessage',
    0.2,
    '{"channel":"#leads","text":"Call booked with Brightline Co."}',
    '200 OK · posted',
  ],
]

const CONTENT: Step[] = [
  ['read', 'notion.pages.get', 0.06, '{"page":"content/brief"}', '200 OK · brief and tone guide'],
  [
    'think',
    'Outline the piece',
    0.14,
    'Audience: past clients and subscribers',
    'Outline: 5 sections',
  ],
  ['write', 'Write the draft', 0.72, 'Length: long form, with 3 images', 'Draft ready for review'],
  ['tool', 'notion.pages.create', 0.08, '{"parent":"content/drafts"}', '201 Created'],
]

const REPORT: Step[] = [
  ['read', 'analytics.reports.get', 0.1, '{"range":"last 7 days"}', '200 OK'],
  ['tool', 'hubspot.deals.list', 0.1, '{"updated_since":"last report"}', '200 OK · deals loaded'],
  ['write', 'Draft report', 0.7, 'Template: client report, plain language', 'Report ready'],
  ['tool', 'notion.pages.create', 0.1, '{"parent":"clients/reports"}', '201 Created'],
]

const INVOICES: Step[] = [
  [
    'tool',
    'stripe.invoices.list',
    0.2,
    '{"status":"open","due_before":"today"}',
    '200 OK · open invoices',
  ],
  [
    'think',
    'Pick overdue invoices',
    0.2,
    'Rule: no more than 2 reminders per client a month',
    'Reminders due, all inside the limit',
  ],
  ['write', 'Draft reminders', 0.4, 'Tone: polite, with the invoice link', 'Reminders ready'],
  ['tool', 'gmail.drafts.create', 0.2, '{"send":"per rules"}', '201 Created'],
]

const HUBSPOT_FAILED: Step[] = [
  [
    'error',
    'hubspot.oauth.refresh',
    0.75,
    '{"app":"northwind-reporting","grant_type":"refresh_token"}',
    '401 Unauthorized\nRefresh token expired on 2026-12-14. Reconnect the app.',
  ],
  [
    'think',
    'Stop and alert the owner',
    0.25,
    'Sync can’t continue without HubSpot access',
    'Alert sent to Katya, the agent’s owner',
  ],
]

const LUMEN_REPORT: RunStep[] = [
  {
    kind: 'think',
    name: 'Plan weekly report',
    durationSec: 3.1,
    input:
      'Goal: weekly report for client Lumen, week of Dec 8–14.\nSources: Google Analytics (demo), HubSpot (demo), last report in Notion.',
    output:
      'Plan: read traffic, read deals, compare with the Dec 8 report, draft 2 pages, save to Notion, wait for approval.',
  },
  {
    kind: 'read',
    name: 'analytics.reports.get',
    durationSec: 6.4,
    input: '{"property":"lumen-web","range":"2026-12-08..2026-12-14"}',
    output: '200 OK\nsessions 18,204 · leads 96 · conversion 0.53%',
  },
  {
    kind: 'error',
    name: 'hubspot.deals.list',
    durationSec: 0.9,
    input: '{"pipeline":"lumen-sales","updated_since":"2026-12-08T00:00:00Z"}',
    output: '401 Unauthorized\nThe token used for this call expired on 2026-12-14.',
  },
  {
    kind: 'think',
    name: 'Fall back to Dec 8 numbers',
    durationSec: 2.4,
    input:
      'HubSpot is unavailable. Options: stop the run, or use the last known deal numbers and flag them.',
    output: 'Use deals from the Dec 8 report and mark them as last week’s numbers in the draft.',
  },
  {
    kind: 'read',
    name: 'notion.pages.get',
    durationSec: 1.8,
    input: '{"page":"clients/lumen/reports/weekly-2026-12-08"}',
    output: '200 OK\n2 pages · deals 14 · pipeline $38,400',
  },
  {
    kind: 'write',
    name: 'Draft report',
    durationSec: 225.2,
    input: 'Template: client weekly report, 2 pages, plain language, 4 charts.',
    output: 'Draft ready: 2 pages, 4 charts.\nLeads and sales are marked “from Dec 8”.',
  },
  {
    kind: 'tool',
    name: 'notion.pages.create',
    durationSec: 2.2,
    input: '{"parent":"clients/lumen/reports","title":"Weekly report · Dec 8–14","status":"draft"}',
    output: '201 Created',
  },
  {
    kind: 'wait',
    name: 'Wait for approval',
    durationSec: null,
    input: 'Rule: reports built with a failed source wait for a person.',
    output: 'Waiting for Alex Morgan before it goes to the client.',
  },
]

const STRIPE_LIMITED: Step[] = [
  ['tool', 'stripe.invoices.list', 0.5, '{"status":"open","limit":100}', '200 OK · page 1 of 3'],
  [
    'error',
    'stripe.invoices.list',
    0.4,
    '{"status":"open","limit":100,"page":2}',
    '429 Too Many Requests\nRetried 3 times with backoff, then stopped.',
  ],
  [
    'think',
    'Stop and alert the owner',
    0.1,
    'Not all invoices were read',
    'Nothing was sent. Alert sent to the owner.',
  ],
]

const HUBSPOT = 'HubSpot sync failed'

interface RunSeed {
  n: number
  agent: number
  title: string
  status: RunStatus
  minutesAgo: number
  durationSec: number
  actions: number
  costUsd: number
  detail: string
  blockedBy?: string
  steps: RunStep[] | Step[]
}

const RUNS: RunSeed[] = [
  {
    n: 1,
    agent: 2,
    title: 'Score 18 new leads from the pricing guide',
    status: 'succeeded',
    minutesAgo: 18,
    durationSec: 192,
    actions: 18,
    costUsd: 1.2,
    detail: '4 marked hot, 14 added to the nurture list.',
    steps: LEADS,
  },
  {
    n: 2,
    agent: 4,
    title: 'Sync HubSpot (demo) contacts',
    status: 'failed',
    minutesAgo: 40,
    durationSec: 1,
    actions: 0,
    costUsd: 0,
    detail: 'The token expired on December 14. This was the second failed try.',
    blockedBy: HUBSPOT,
    steps: HUBSPOT_FAILED,
  },
  {
    n: 3,
    agent: 5,
    title: 'Payment reminders',
    status: 'succeeded',
    minutesAgo: 55,
    durationSec: 64,
    actions: 12,
    costUsd: 0.62,
    detail: '12 reminders sent, all inside your limit of 2 per client a month.',
    steps: INVOICES,
  },
  {
    n: 4,
    agent: 4,
    title: 'Weekly report for client Lumen',
    status: 'warning',
    minutesAgo: 65,
    durationSec: 242,
    actions: 6,
    costUsd: 0.38,
    detail:
      'HubSpot didn’t answer, so the report uses last week’s deal numbers. It waits for you before it goes to the client.',
    blockedBy: HUBSPOT,
    steps: LUMEN_REPORT,
  },
  {
    n: 5,
    agent: 1,
    title: 'Send approved replies',
    status: 'succeeded',
    minutesAgo: 70,
    durationSec: 40,
    actions: 6,
    costUsd: 0.62,
    detail: 'Sent 6 replies after a person approved them.',
    steps: SEND_APPROVED,
  },
  {
    n: 6,
    agent: 2,
    title: 'Book a discovery call with Brightline Co.',
    status: 'succeeded',
    minutesAgo: 95,
    durationSec: 48,
    actions: 3,
    costUsd: 0.25,
    detail: 'Booked for Thursday at 11:00, inside working hours.',
    steps: BOOKING,
  },
  {
    n: 7,
    agent: 4,
    title: 'Sync HubSpot (demo) contacts',
    status: 'failed',
    minutesAgo: 100,
    durationSec: 1,
    actions: 0,
    costUsd: 0,
    detail: 'The token expired on December 14.',
    blockedBy: HUBSPOT,
    steps: HUBSPOT_FAILED,
  },
  {
    n: 8,
    agent: 1,
    title: 'Answer support emails',
    status: 'succeeded',
    minutesAgo: 130,
    durationSec: 125,
    actions: 22,
    costUsd: 1.9,
    detail:
      '17 replies sent under your rules. The reply to Nova Bakery waits for approval because it promises money.',
    steps: SUPPORT,
  },
  {
    n: 9,
    agent: 3,
    title: 'Newsletter draft “Holiday hours”',
    status: 'warning',
    minutesAgo: 150,
    durationSec: 552,
    actions: 7,
    costUsd: 4.3,
    detail: 'The draft is ready, but it cost 40% more than a newsletter usually does.',
    steps: CONTENT,
  },
  {
    n: 10,
    agent: 3,
    title: 'LinkedIn post: five lessons from our rebrand',
    status: 'succeeded',
    minutesAgo: 200,
    durationSec: 150,
    actions: 5,
    costUsd: 2.1,
    detail: 'Draft ready. Publishing waits for a person because it is a public post.',
    steps: CONTENT,
  },
  {
    n: 11,
    agent: 2,
    title: 'Lead enrichment',
    status: 'succeeded',
    minutesAgo: 240,
    durationSec: 210,
    actions: 20,
    costUsd: 1.4,
    detail: '20 leads enriched with company size and website.',
    steps: LEADS,
  },
  {
    n: 12,
    agent: 5,
    title: 'Overdue invoice check',
    status: 'succeeded',
    minutesAgo: 280,
    durationSec: 90,
    actions: 20,
    costUsd: 0.85,
    detail: '20 open invoices checked, 3 overdue.',
    steps: INVOICES,
  },
  {
    n: 13,
    agent: 1,
    title: 'Support inbox triage',
    status: 'succeeded',
    minutesAgo: 300,
    durationSec: 118,
    actions: 6,
    costUsd: 0.58,
    detail: '6 emails sorted and labelled.',
    steps: SUPPORT,
  },
  {
    n: 14,
    agent: 5,
    title: 'Overdue invoice check',
    status: 'failed',
    minutesAgo: 1770,
    durationSec: 21,
    actions: 2,
    costUsd: 0.02,
    detail: 'Stripe (demo) limited the requests, so not every invoice was read. Nothing was sent.',
    steps: STRIPE_LIMITED,
  },
  {
    n: 15,
    agent: 1,
    title: 'Support inbox triage',
    status: 'succeeded',
    minutesAgo: 1740,
    durationSec: 125,
    actions: 18,
    costUsd: 0.22,
    detail: '18 emails sorted and labelled.',
    steps: SUPPORT,
  },
  {
    n: 16,
    agent: 3,
    title: 'Newsletter draft “New January courses”',
    status: 'succeeded',
    minutesAgo: 2900,
    durationSec: 400,
    actions: 9,
    costUsd: 6.2,
    detail: 'Draft approved and scheduled.',
    steps: CONTENT,
  },
  {
    n: 17,
    agent: 2,
    title: 'Lead scoring batch',
    status: 'succeeded',
    minutesAgo: 4400,
    durationSec: 186,
    actions: 38,
    costUsd: 0.39,
    detail: '38 leads scored, 6 above 70.',
    steps: LEADS,
  },
  {
    n: 18,
    agent: 5,
    title: 'Payment reminders',
    status: 'succeeded',
    minutesAgo: 10_100,
    durationSec: 71,
    actions: 14,
    costUsd: 0.11,
    detail: '14 reminders sent, all inside your limit.',
    steps: INVOICES,
  },
  {
    n: 19,
    agent: 4,
    title: 'Weekly report for client Lumen',
    status: 'succeeded',
    minutesAgo: 11_500,
    durationSec: 220,
    actions: 7,
    costUsd: 0.34,
    detail: 'Report sent to Lumen after approval.',
    steps: REPORT,
  },
]

const isTuple = (steps: RunStep[] | Step[]): steps is Step[] => Array.isArray(steps[0])

/** Newest first, like the run history. */
export function seedRuns(now: number): Run[] {
  return RUNS.map((run) => ({
    id: runId(run.n),
    agentId: agentId(run.agent),
    title: run.title,
    status: run.status,
    detail: run.detail,
    blockedBy: run.blockedBy ?? null,
    startedAt: minutesAgo(now, run.minutesAgo),
    durationSec: run.durationSec,
    actions: run.actions,
    costUsd: run.costUsd,
    steps: isTuple(run.steps)
      ? trace(run.durationSec, run.steps)
      : run.steps.map((step) => ({ ...step })),
  })).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}
