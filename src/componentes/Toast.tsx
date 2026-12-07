import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { CircleCheck, PartyPopper } from 'lucide-react'

interface Aviso {
  texto: string
  tom?: 'normal' | 'festa'
  acao?: { rotulo: string; fazer: () => void }
}

const Ctx = createContext<(a: Aviso) => void>(() => {})

/** Mostra um aviso rápido na parte de baixo da tela */
export const useAviso = () => useContext(Ctx)

export function AvisoProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<(Aviso & { id: number }) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const mostrar = useCallback((a: Aviso) => {
    clearTimeout(timer.current)
    setAviso({ ...a, id: Date.now() })
    timer.current = setTimeout(() => setAviso(null), a.acao ? 6000 : 3500)
  }, [])

  return (
    <Ctx.Provider value={mostrar}>
      {children}
      {aviso && (
        <div key={aviso.id} className={`toast ${aviso.tom === 'festa' ? 'festa' : ''}`} role="status">
          {aviso.tom === 'festa' ? <PartyPopper size={20} aria-hidden /> : <CircleCheck size={20} aria-hidden />}
          <span>{aviso.texto}</span>
          {aviso.acao && (
            <button onClick={() => { aviso.acao!.fazer(); setAviso(null) }}>{aviso.acao.rotulo}</button>
          )}
        </div>
      )}
    </Ctx.Provider>
  )
}
