import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { App } from '../App'
import { createDemoAdapter } from '../lib/demo'

/** Renders the whole app on the in-memory demo workspace. */
export async function renderApp(path: string, { signedIn = true } = {}) {
  const adapter = createDemoAdapter({ storage: null })
  if (signedIn) await adapter.signInDemo()
  const user = userEvent.setup()
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App adapter={adapter} />
    </MemoryRouter>,
  )
  return { adapter, user, ...view }
}
