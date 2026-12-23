import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary'
type Size = 'md' | 'sm'

export const buttonClass = (variant: Variant = 'secondary', size: Size = 'md', extra?: string) =>
  ['btn', variant === 'primary' && 'btn-p', size === 'sm' && 'btn-sm', extra]
    .filter(Boolean)
    .join(' ')

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** Shows a spinner, blocks clicks and tells assistive tech the action is running. */
  busy?: boolean
}

export function Button({
  variant,
  size,
  busy = false,
  className,
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      {busy && <span className="spin" aria-hidden="true" />}
      {children}
    </button>
  )
}
