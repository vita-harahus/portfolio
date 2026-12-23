import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Icon } from './Icon'

interface ToastInput {
  message: string
  /** Optional action, e.g. Undo. */
  action?: { label: string; run(): void }
}

interface ToastState extends ToastInput {
  key: number
}

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null)

const VISIBLE_MS = 8000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const [paused, setPaused] = useState(false)
  const counter = useRef(0)

  const show = useCallback((next: ToastInput) => {
    counter.current += 1
    setToast({ ...next, key: counter.current })
  }, [])

  const close = useCallback(() => {
    setToast(null)
  }, [])

  useEffect(() => {
    if (!toast || paused) return
    const timer = window.setTimeout(close, VISIBLE_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [toast, paused, close])

  useEffect(() => {
    if (!toast) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [toast, close])

  const value = useMemo(() => show, [show])

  return (
    <ToastContext value={value}>
      {children}
      <div className="toast-slot" role="status" aria-live="polite">
        {toast && (
          <div
            key={toast.key}
            className="toast"
            onMouseEnter={() => {
              setPaused(true)
            }}
            onMouseLeave={() => {
              setPaused(false)
            }}
            onFocus={() => {
              setPaused(true)
            }}
            onBlur={() => {
              setPaused(false)
            }}
          >
            <Icon name="check" size={16} />
            <span className="toast-m">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.run()
                  close()
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  )
}

export function useToast() {
  const show = use(ToastContext)
  if (!show) throw new Error('useToast must be used inside ToastProvider')
  return show
}
