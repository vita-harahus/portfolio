import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useStore } from '../lib/store'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, authReady } = useStore()
  const location = useLocation()
  if (!authReady) {
    return (
      <div className="splash" aria-busy="true">
        <p className="muted">Opening Control Room…</p>
      </div>
    )
  }
  if (!session) return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  return children
}
