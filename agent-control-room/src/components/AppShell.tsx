import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useMode } from '../lib/theme'
import { useStore, waitingOf } from '../lib/store'
import { Avatar } from './Avatar'
import { Icon, Logo } from './Icon'
import { Switch } from './Switch'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase()

export function AppShell() {
  const { session, agents, approvals, signOut } = useStore()
  const [mode, setMode] = useMode()
  const navigate = useNavigate()
  const waiting = waitingOf(approvals).length
  const paused = agents.filter((agent) => agent.pausedAt).length

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="side g">
        <div className="brand">
          <Logo />
          <span>Control Room</span>
        </div>
        <nav aria-label="Main">
          <NavLink to="/" end>
            <Icon name="today" />
            <span className="x">Today</span>
          </NavLink>
          <NavLink to="/approvals">
            <Icon name="inbox" />
            <span className="x">Approvals</span>
            {waiting > 0 && (
              <span className="n">
                {waiting}
                <span className="sr-only"> waiting</span>
              </span>
            )}
          </NavLink>
          <NavLink to="/agents">
            <Icon name="agents" />
            <span className="x">Agents</span>
            {paused > 0 && (
              <span className="n n-quiet">
                {paused}
                <span className="sr-only"> paused</span>
              </span>
            )}
          </NavLink>
          <NavLink to="/runs">
            <Icon name="runs" />
            <span className="x">Runs</span>
          </NavLink>
        </nav>
        <div className="side-ft">
          <Switch
            label="Night"
            checked={mode === 'night'}
            onChange={(on) => {
              setMode(on ? 'night' : 'day')
            }}
          />
          {session && (
            <div className="me">
              <Avatar initials={initials(session.user.name)} label={session.user.name} />
              <div className="me-t">
                <div className="t">{session.user.name}</div>
                <div className="s">{session.workspace.name}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => {
                  void signOut().then(() => {
                    void navigate('/signin', { replace: true })
                  })
                }}
              >
                <Icon name="out" />
              </button>
            </div>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
