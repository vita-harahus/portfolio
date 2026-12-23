import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/render'

describe('sign in', () => {
  it('sends a signed-out visitor to sign in', async () => {
    await renderApp('/', { signedIn: false })
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('opens Today after continuing with the demo workspace', async () => {
    const { user } = await renderApp('/', { signedIn: false })
    await user.click(await screen.findByRole('button', { name: 'Continue with demo workspace' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Calm skies. Seven things need you.' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Approvals/ })).toBeInTheDocument()
  })

  it('returns to the page that asked for sign in', async () => {
    const { user } = await renderApp('/approvals', { signedIn: false })
    await user.click(await screen.findByRole('button', { name: 'Continue with demo workspace' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
  })

  it('signs out from the shell', async () => {
    const { user } = await renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })
})
