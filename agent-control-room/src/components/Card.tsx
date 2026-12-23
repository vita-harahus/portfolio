import { useId, type ReactNode } from 'react'

interface CardProps {
  title?: ReactNode
  /** Short text on the right of the title, e.g. "Oldest first". */
  meta?: ReactNode
  className?: string
  children: ReactNode
}

/** The one glass surface. Never nest a Card inside a Card. */
export function Card({ title, meta, className, children }: CardProps) {
  const id = useId()
  return (
    <section
      className={['card g', className].filter(Boolean).join(' ')}
      aria-labelledby={title ? id : undefined}
    >
      {title !== undefined && (
        <div className="hd">
          <h2 id={id}>{title}</h2>
          {meta !== undefined && <span className="muted">{meta}</span>}
        </div>
      )}
      {children}
    </section>
  )
}
