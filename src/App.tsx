import { useEffect, useState } from 'react'
import { CalendarDays, Clock, Settings } from 'lucide-react'
import type { Dados, Registro } from './lib/tipos'
import { carregar, pedirPersistencia, salvar } from './lib/armazenamento'
import { dataISO } from './lib/tempo'
import Hoje from './telas/Hoje'
import Mes from './telas/Mes'
import Ajustes from './telas/Ajustes'
import EditarDia from './telas/EditarDia'

type Aba = 'hoje' | 'mes' | 'ajustes'

export default function App() {
  const [dados, setDados] = useState<Dados>(carregar)
  const [aba, setAba] = useState<Aba>('hoje')
  const [editando, setEditando] = useState<string | null>(null)
  const [agora, setAgora] = useState(() => new Date())

  useEffect(() => { salvar(dados) }, [dados])
  useEffect(() => { void pedirPersistencia() }, [])
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 15_000)
    const voltou = () => document.visibilityState === 'visible' && setAgora(new Date())
    document.addEventListener('visibilitychange', voltou)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', voltou) }
  }, [])

  const salvarRegistro = (data: string, reg: Registro | null) =>
    setDados((d) => {
      const registros = { ...d.registros }
      if (reg) registros[data] = reg
      else delete registros[data]
      return { ...d, registros }
    })

  return (
    <div className="app">
      <main>
        {aba === 'hoje' && (
          <Hoje dados={dados} agora={agora} salvarRegistro={salvarRegistro} editar={() => setEditando(dataISO(agora))} />
        )}
        {aba === 'mes' && <Mes dados={dados} hoje={dataISO(agora)} editar={setEditando} />}
        {aba === 'ajustes' && <Ajustes dados={dados} setDados={setDados} />}
      </main>

      <nav className="abas">
        <button className={aba === 'hoje' ? 'ativa' : ''} onClick={() => setAba('hoje')}>
          <Clock size={22} aria-hidden />Hoje
        </button>
        <button className={aba === 'mes' ? 'ativa' : ''} onClick={() => setAba('mes')}>
          <CalendarDays size={22} aria-hidden />Mês
        </button>
        <button className={aba === 'ajustes' ? 'ativa' : ''} onClick={() => setAba('ajustes')}>
          <Settings size={22} aria-hidden />Ajustes
        </button>
      </nav>

      {editando && (
        <EditarDia
          data={editando}
          dados={dados}
          fechar={() => setEditando(null)}
          salvar={(reg) => { salvarRegistro(editando, reg); setEditando(null) }}
        />
      )}
    </div>
  )
}
