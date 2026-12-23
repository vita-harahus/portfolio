import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/render'

const CONTENT = '00000000-0000-4000-8000-0000000000a3'

const toast = () => screen.getByRole('status')

describe('agents', () => {
  it('lists every agent with its state, actions today and spend against the daily limit', async () => {
    const { user } = await renderApp('/agents')

    const list = await screen.findByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    const card = within(list).getByRole('link', { name: 'Content Agent' }).closest('li')
    if (!card) throw new Error('no card')
    expect(within(card).getByText('Waiting for you', { selector: '.tag' })).toBeInTheDocument()
    expect(within(card).getByText('$6.40')).toBeInTheDocument()
    expect(within(card).getByText('of $8 a day')).toBeInTheDocument()
    expect(within(card).getByRole('img', { name: '80% of the daily limit used' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Paused' }))
    expect(screen.getByText('No agent is paused.')).toBeInTheDocument()
  })

  it('pauses an agent, shows it paused on Agents and Today, then resumes it', async () => {
    const { user, adapter } = await renderApp(`/agents/${CONTENT}`)

    await user.click(await screen.findByRole('button', { name: 'Pause agent' }))
    expect(await within(toast()).findByText(/^Paused Content Agent/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Content Agent: Paused' })).toBeInTheDocument()
    expect(screen.getByText(/Nothing runs until you resume it\. Requests/)).toBeInTheDocument()
    expect((await adapter.listAgents()).find((agent) => agent.id === CONTENT)?.pausedAt).not.toBe(
      null,
    )

    await user.click(screen.getByRole('link', { name: 'All agents' }))
    await user.click(await screen.findByRole('button', { name: 'Paused' }))
    expect(screen.getByRole('link', { name: 'Content Agent' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)

    await user.click(screen.getByRole('link', { name: /^Today/ }))
    const today = await screen.findByRole('link', { name: /Content Agent: Paused/ })
    expect(today).toHaveTextContent('Paused · nothing runs until you resume it')
    expect(within(today).getByText('Paused', { selector: '.tag' })).toBeInTheDocument()

    await user.click(today)
    await user.click(await screen.findByRole('button', { name: 'Resume agent' }))
    expect(await within(toast()).findByText('Content Agent is running again.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Pause agent' })).toBeInTheDocument()
    expect((await adapter.listAgents()).find((agent) => agent.id === CONTENT)?.pausedAt).toBe(null)

    await user.click(screen.getByRole('link', { name: /^Today/ }))
    expect(
      await screen.findByRole('link', { name: /Content Agent: Waiting for you/ }),
    ).toBeVisible()
  })

  it('edits the daily limit with a monthly helper, saves it and undoes it', async () => {
    const { user, adapter } = await renderApp(`/agents/${CONTENT}`)

    const input = await screen.findByLabelText('Daily limit, USD per day')
    expect(input).toHaveValue(8)
    expect(screen.getByText('about $240 per month')).toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Save limit' })
    expect(save).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Increase daily limit' }))
    await user.click(screen.getByRole('button', { name: 'Increase daily limit' }))
    expect(input).toHaveValue(10)
    expect(screen.getByText('about $300 per month')).toBeInTheDocument()
    expect(screen.getByText(/New limit:/)).toHaveTextContent(
      'New limit: $10 per day for Content Agent, about $300 per month (now $8).',
    )

    await user.click(save)
    expect(
      await within(toast()).findByText('Daily limit for Content Agent: $10 per day.'),
    ).toBeVisible()
    expect(screen.getByLabelText('Daily limit, USD per day')).toHaveValue(10)
    expect(screen.getByText('of $10 daily limit')).toBeInTheDocument()
    expect((await adapter.listAgents()).find((agent) => agent.id === CONTENT)?.dailyLimitUsd).toBe(
      10,
    )

    await user.click(within(toast()).getByRole('button', { name: 'Undo' }))
    expect(await within(toast()).findByText('Back to $8 per day for Content Agent.')).toBeVisible()
    expect(screen.getByLabelText('Daily limit, USD per day')).toHaveValue(8)
    expect((await adapter.listAgents()).find((agent) => agent.id === CONTENT)?.dailyLimitUsd).toBe(
      8,
    )
  })

  it('explains a daily limit it cannot save', async () => {
    const { user } = await renderApp(`/agents/${CONTENT}`)
    const input = await screen.findByLabelText('Daily limit, USD per day')
    await user.clear(input)
    await user.type(input, '250')
    await user.click(screen.getByRole('button', { name: 'Save limit' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose between $1 and $100 a day.')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveFocus()
  })
})
