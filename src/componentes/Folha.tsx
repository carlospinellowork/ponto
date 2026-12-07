import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: ReactNode
  fechar: () => void
  children: ReactNode
}

/** Janela que sobe de baixo da tela (bottom sheet) */
export default function Folha({ titulo, fechar, children }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [fechar])

  return (
    <div className="fundo" onClick={fechar}>
      <div className="folha" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <header>
          <h2>{titulo}</h2>
          <button className="icone" onClick={fechar} aria-label="Fechar"><X size={22} /></button>
        </header>
        {children}
      </div>
    </div>
  )
}
