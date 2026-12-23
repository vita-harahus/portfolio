import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../components/Button'
import { Icon, Logo } from '../components/Icon'
import { useStore } from '../lib/store'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function fromState(state: unknown): string {
  if (state && typeof state === 'object' && 'from' in state && typeof state.from === 'string') {
    return state.from.startsWith('/') && state.from !== '/signin' ? state.from : '/'
  }
  return '/'
}

export function SignIn() {
  const { adapter, session, signInDemo } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const to = fromState(location.state)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  if (session && !busy) return <Navigate to={to} replace />

  const openDemo = async () => {
    setBusy(true)
    setError(null)
    try {
      await signInDemo()
      void navigate(to, { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open the demo workspace.')
      setBusy(false)
    }
  }

  const sendLink = async () => {
    const value = email.trim()
    if (!EMAIL.test(value)) {
      setError('Enter a work email like name@company.com.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await adapter.sendMagicLink(value)
    setBusy(false)
    if (result.ok) setSentTo(value)
    else setError(result.error)
  }

  return (
    <div className="auth-page">
      <section className="auth g" aria-labelledby="si-h">
        <div className="brand">
          <Logo />
          <span>Control Room</span>
        </div>
        {sentTo ? (
          <div className="auth-step">
            <span className="big-ic">
              <Icon name="mail" size={28} />
            </span>
            <h1 id="si-h">Check your inbox</h1>
            <p className="lede">
              We sent a sign-in link to <b className="em">{sentTo}</b>.
            </p>
            <button
              type="button"
              className="skip"
              onClick={() => {
                setSentTo(null)
              }}
            >
              Use another email
            </button>
          </div>
        ) : (
          <div className="auth-step">
            <h1 id="si-h">Sign in</h1>
            <p className="lede">Watch and steer your AI agents in one place.</p>
            {adapter.mode === 'demo' ? (
              <>
                <Button variant="primary" busy={busy} onClick={() => void openDemo()}>
                  Continue with demo workspace
                </Button>
                {error && (
                  <p className="errt" role="alert">
                    {error}
                  </p>
                )}
                <p className="fine">
                  Supabase isn’t connected, so this opens Northwind Studio, a workspace filled with
                  synthetic data.
                </p>
              </>
            ) : (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  void sendLink()
                }}
              >
                <div className="fld">
                  <label htmlFor="si-email">Work email</label>
                  <input
                    id="si-email"
                    className="inp"
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    value={email}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'si-err' : undefined}
                    onChange={(event) => {
                      setEmail(event.target.value)
                    }}
                  />
                </div>
                {error && (
                  <p className="errt" id="si-err" role="alert">
                    {error}
                  </p>
                )}
                <Button variant="primary" type="submit" busy={busy}>
                  Email me a sign-in link
                </Button>
                <p className="fine">No password needed. Only invited teammates can sign in.</p>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
