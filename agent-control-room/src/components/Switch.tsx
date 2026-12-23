import { useId } from 'react'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  const id = useId()
  return (
    <span className="sw-row">
      <span id={id} className="sw-l">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        className="sw"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => {
          onChange(!checked)
        }}
      />
    </span>
  )
}
