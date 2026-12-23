import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/render'

const LUMEN_RUN = '00000000-0000-4000-8000-000000000c04'
const REPORTING = '00000000-0000-4000-8000-0000000000a4'

const runList = () => screen.getByRole('list', { name: 'Runs' })

describe('runs', () => {
  it('filters the history by status and agent', async () => {
    const { user } = await renderApp('/runs')

    expect(await screen.findByText('19 runs shown')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Failed' }))
    expect(screen.getByText('3 runs shown')).toBeInTheDocument()
    expect(within(runList()).getAllByText('Failed')).toHaveLength(3)

    await user.selectOptions(screen.getByLabelText('Agent'), 'Reporting Agent')
    expect(screen.getByText('2 runs shown')).toBeInTheDocument()
    expect(within(runList()).getAllByText('Sync HubSpot (demo) contacts')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Succeeded' }))
    expect(screen.getByText('1 run shown')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Warning' }))
    await user.selectOptions(screen.getByLabelText('Agent'), 'Invoice Chaser')
    expect(screen.getByText('No runs match these filters.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show all runs' }))
    expect(screen.getByText('19 runs shown')).toBeInTheDocument()
  })

  it('opens a run with its step trace and what blocked it, and goes back to the same filter', async () => {
    const { user } = await renderApp(`/runs?agent=${REPORTING}`)

    const link = await screen.findByRole('link', { name: /Weekly report for client Lumen.*Today/ })
    expect(link).toHaveAttribute('href', `/runs/${LUMEN_RUN}`)
    await user.click(link)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Weekly report for client Lumen' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Done with warning')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Blocked by: HubSpot sync failed')

    const steps = within(screen.getByRole('region', { name: /Steps/ })).getAllByRole('listitem')
    expect(steps).toHaveLength(8)
    expect(steps[2]).toHaveTextContent('Error')
    expect(steps[2]).toHaveTextContent('hubspot.deals.list')
    expect(steps[2]).toHaveTextContent('401 Unauthorized')
    expect(steps[7]).toHaveTextContent('Wait for approval')
    expect(steps[7]).toHaveTextContent('Still open')

    const facts = screen.getByRole('region', { name: 'About this run' })
    expect(within(facts).getByText('4 min 2 s')).toBeInTheDocument()
    expect(within(facts).getByText('$0.38')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'All runs' }))
    expect(await screen.findByText('4 runs shown')).toBeInTheDocument()
    expect(screen.getByLabelText('Agent')).toHaveValue(REPORTING)
  })

  it('shows no blocked note on a run that finished cleanly', async () => {
    await renderApp('/runs/00000000-0000-4000-8000-000000000c03')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Payment reminders' }),
    ).toBeVisible()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })
})
