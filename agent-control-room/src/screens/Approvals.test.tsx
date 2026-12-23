import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/render'

const NOVA = '00000000-0000-4000-8000-0000000000b1'

const waitingList = () => screen.getByRole('list')

describe('approvals inbox', () => {
  it('approves, removes the item from waiting, and undo brings it back', async () => {
    const { user, adapter } = await renderApp(`/approvals/${NOVA}`)

    expect(
      await screen.findByRole('heading', { level: 2, name: /Nova Bakery/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('Approvals · 7 waiting')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('Approved: Nova Bakery reply')).toBeInTheDocument()
    expect(screen.getByText('Approvals · 6 waiting')).toBeInTheDocument()
    // The next waiting item opens, oldest first.
    expect(await screen.findByRole('heading', { level: 2, name: /HubSpot/ })).toBeInTheDocument()
    expect(within(waitingList()).queryByText('Nova Bakery reply')).not.toBeInTheDocument()
    expect((await adapter.listApprovals()).find((item) => item.id === NOVA)?.status).toBe(
      'approved',
    )

    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }))

    expect(await screen.findByText('Approvals · 7 waiting')).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { level: 2, name: /Nova Bakery/ }),
    ).toBeInTheDocument()
    expect(within(waitingList()).getByText('Nova Bakery reply')).toBeInTheDocument()
    expect((await adapter.listApprovals()).find((item) => item.id === NOVA)?.status).toBe('waiting')
  })

  it('asks for a note before rejecting', async () => {
    const { user } = await renderApp(`/approvals/${NOVA}`)
    await user.click(await screen.findByRole('button', { name: 'Reject' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Add a short note')
    const note = screen.getByLabelText('Note for the agent')
    expect(note).toHaveFocus()
    expect(note).toHaveAttribute('aria-invalid', 'true')

    await user.type(note, 'Offer a new cake, not a refund.')
    await user.click(screen.getByRole('button', { name: 'Reject' }))
    expect(await screen.findByText('Rejected: Nova Bakery reply')).toBeInTheDocument()
    expect(screen.getByText('Approvals · 6 waiting')).toBeInTheDocument()
  })

  it('filters the list and closes the toast with Escape', async () => {
    const { user } = await renderApp('/approvals')
    await user.click(await screen.findByRole('button', { name: 'High risk' }))
    expect(screen.getByText('2 requests shown')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText(/^Approved:/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByText(/^Approved:/)).not.toBeInTheDocument()
  })

  it('keeps Today in sync with decisions', async () => {
    const { user } = await renderApp(`/approvals/${NOVA}`)
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await user.click(screen.getByRole('link', { name: /Today/ }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Calm skies. Six things need you.' }),
    ).toBeInTheDocument()
  })
})
