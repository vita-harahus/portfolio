import { useCallback, useEffect, useState } from 'react'

export type Mode = 'day' | 'night'
const KEY = 'acr.mode'

function readMode(): Mode {
  try {
    return localStorage.getItem(KEY) === 'night' ? 'night' : 'day'
  } catch {
    return 'day'
  }
}

/** Day is the default; night sets data-mode="night" on <html>. */
export function useMode(): [Mode, (next: Mode) => void] {
  const [mode, setModeState] = useState<Mode>(readMode)

  useEffect(() => {
    const root = document.documentElement
    if (mode === 'night') root.dataset.mode = 'night'
    else delete root.dataset.mode
  }, [mode])

  const setMode = useCallback((next: Mode) => {
    setModeState(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  }, [])

  return [mode, setMode]
}
