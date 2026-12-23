import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { StoreProvider } from './lib/store'
import type { DataAdapter } from './lib/types'
import { AgentDetail } from './screens/AgentDetail'
import { Agents } from './screens/Agents'
import { Approvals } from './screens/Approvals'
import { RequireAuth } from './screens/RequireAuth'
import { RunDetail } from './screens/RunDetail'
import { Runs } from './screens/Runs'
import { SignIn } from './screens/SignIn'
import { Today } from './screens/Today'

export function App({ adapter }: { adapter: DataAdapter }) {
  return (
    <StoreProvider adapter={adapter}>
      <ToastProvider>
        <Routes>
          <Route path="/signin" element={<SignIn />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Today />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="approvals/:id" element={<Approvals />} />
            <Route path="agents" element={<Agents />} />
            <Route path="agents/:id" element={<AgentDetail />} />
            <Route path="runs" element={<Runs />} />
            <Route path="runs/:id" element={<RunDetail />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </StoreProvider>
  )
}
