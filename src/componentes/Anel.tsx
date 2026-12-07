import type { ReactNode } from 'react'

interface Props {
  /** 0..1 (acima de 1 mostra o anel cheio na cor de "a mais") */
  progresso: number
  children: ReactNode
}

/** Círculo que vai enchendo conforme a jornada do dia é cumprida */
export default function Anel({ progresso, children }: Props) {
  const r = 88
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, progresso))
  const cheio = progresso >= 1
  return (
    <div className="anel">
      <svg viewBox="0 0 200 200" aria-hidden>
        <circle cx="100" cy="100" r={r} className="anel-trilho" />
        <circle
          cx="100" cy="100" r={r}
          className={`anel-progresso${cheio ? ' cheio' : ''}`}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          transform="rotate(-90 100 100)"
        />
      </svg>
      <div className="anel-centro">{children}</div>
    </div>
  )
}
