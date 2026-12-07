import { useEffect, useState } from 'react'
import { CalendarDays, Clock, Settings } from 'lucide-react'
import type { Config, Dados, Registro } from './lib/tipos'
import { backupJSON, carregar, compartilharOuBaixar, pedirPersistencia, salvar } from './lib/armazenamento'
import { dataISO, deISO } from './lib/tempo'
import { AvisoProvider, useAviso } from './componentes/Toast'
import Hoje from './telas/Hoje'
import Mes from './telas/Mes'
import Ajustes from './telas/Ajustes'
import EditarDia from './telas/EditarDia'
import BoasVindas from './telas/BoasVindas'

type Aba = 'hoje' | 'mes' | 'ajustes'

export default function App() {
  return (
    <AvisoProvider>
      <Conteudo />
    </AvisoProvider>
  )
}

function Conteudo() {
  const aviso = useAviso()
  const [dados, setDados] = useState<Dados>(carregar)
  const [aba, setAba] = useState<Aba>('hoje')
  const [editando, setEditando] = useState<string | null>(null)
  const [refazendo, setRefazendo] = useState(false)
  const [agora, setAgora] = useState(() => new Date())
  const { config } = dados

  useEffect(() => { salvar(dados) }, [dados])
  useEffect(() => { void pedirPersistencia() }, [])
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 15_000)
    const voltou = () => document.visibilityState === 'visible' && setAgora(new Date())
    document.addEventListener('visibilitychange', voltou)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', voltou) }
  }, [])

  // Tema e tamanho da letra
  useEffect(() => {
    const html = document.documentElement
    html.dataset.tema = config.tema
    html.classList.toggle('letra-grande', config.letraGrande)
  }, [config.tema, config.letraGrande])

  const setConfig = (parcial: Partial<Config>) => setDados((d) => ({ ...d, config: { ...d.config, ...parcial } }))

  const salvarRegistro = (data: string, reg: Registro | null) =>
    setDados((d) => {
      const registros = { ...d.registros }
      if (reg) registros[data] = reg
      else delete registros[data]
      return { ...d, registros }
    })

  const salvarBackup = async () => {
    const hoje = dataISO(new Date())
    await compartilharOuBaixar(`ponto-copia-${hoje}.json`, backupJSON(dados))
    setConfig({ ultimoBackup: hoje, lembreteBackupApos: undefined })
    aviso({ texto: 'Cópia salva. Guarde o arquivo em um lugar seguro.' })
  }

  const adiarBackup = () => {
    const d = deISO(dataISO(new Date()))
    d.setDate(d.getDate() + 7)
    setConfig({ lembreteBackupApos: dataISO(d) })
  }

  const temRegistros = Object.keys(dados.registros).length > 0
  if (refazendo || (!config.configurado && !temRegistros)) {
    return (
      <BoasVindas
        config={config}
        temRegistros={temRegistros}
        cancelar={refazendo ? () => setRefazendo(false) : undefined}
        concluir={(c) => { setDados((d) => ({ ...d, config: c })); setRefazendo(false); setAba('hoje') }}
      />
    )
  }

  return (
    <div className="app">
      <main>
        {aba === 'hoje' && (
          <Hoje dados={dados} agora={agora} salvarRegistro={salvarRegistro} editar={setEditando}
            salvarBackup={salvarBackup} adiarBackup={adiarBackup} />
        )}
        {aba === 'mes' && <Mes dados={dados} hoje={dataISO(agora)} editar={setEditando} />}
        {aba === 'ajustes' && (
          <Ajustes dados={dados} setDados={setDados} salvarBackup={salvarBackup} refazerInicio={() => setRefazendo(true)} />
        )}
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
          salvar={(reg) => { salvarRegistro(editando, reg); setEditando(null); aviso({ texto: reg ? 'Dia salvo' : 'Registro apagado' }) }}
        />
      )}
    </div>
  )
}
