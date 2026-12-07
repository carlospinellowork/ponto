import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, FileSpreadsheet, List, Loader2, MessageCircle } from 'lucide-react'
import type { Dados } from '../lib/tipos'
import { calcularDia, resumir, saldoBanco, type ResultadoDia } from '../lib/calculo'
import { dataISO, deISO, diasDoMes, formatarMin, nomeDia, nomeMes } from '../lib/tempo'
import { duracao, fraseBanco } from '../lib/frases'
import { compartilharOuBaixar } from '../lib/armazenamento'
import Calendario, { LEGENDA, situacaoDoDia } from '../componentes/Calendario'
import GraficoBanco from '../componentes/GraficoBanco'
import Ajuda from '../componentes/Ajuda'

interface Props {
  dados: Dados
  hoje: string
  editar: (data: string) => void
}

function diaAnterior(iso: string): string {
  const d = deISO(iso)
  d.setDate(d.getDate() - 1)
  return dataISO(d)
}

function sinal(min: number): string {
  return min === 0 ? '0min' : `${min > 0 ? '+' : '−'}${duracao(min)}`
}

export default function Mes({ dados, hoje, editar }: Props) {
  const [ano0, mes0] = hoje.split('-').map(Number)
  const [ref, setRef] = useState({ ano: ano0, mes: mes0 - 1 })
  const [modo, setModo] = useState<'calendario' | 'lista'>('calendario')
  const [gerando, setGerando] = useState(false)
  const { config } = dados

  const datas = diasDoMes(ref.ano, ref.mes)
  const dias = datas.map((d) => calcularDia(d, dados.registros[d], config))
  const res = resumir(dias.filter((d) => d.data >= config.inicio), hoje)
  const ultimoDia = datas[datas.length - 1]
  const bancoFim = saldoBanco(dados, ultimoDia < hoje ? ultimoDia : hoje)
  const mesTitulo = `${nomeMes(ref.mes)} ${ref.ano}`

  // Banco ao fim de cada dia, até hoje
  const pontos: { data: string; bancoMin: number }[] = []
  let banco = saldoBanco(dados, diaAnterior(datas[0]))
  for (const d of dias) {
    if (d.data > hoje) break
    if (d.saldoMin !== null && d.data >= config.inicio) banco += d.saldoMin
    pontos.push({ data: d.data, bancoMin: banco })
  }

  const mudar = (delta: number) =>
    setRef(({ ano, mes }) => {
      const m = mes + delta
      return { ano: ano + Math.floor(m / 12), mes: ((m % 12) + 12) % 12 }
    })

  const exportar = async () => {
    setGerando(true)
    try {
      const { gerarExcel } = await import('../lib/excel')
      const nome = `ponto-${ref.ano}-${String(ref.mes + 1).padStart(2, '0')}.xlsx`
      await compartilharOuBaixar(nome, gerarExcel(dados, datas[0], ultimoDia))
    } finally {
      setGerando(false)
    }
  }

  const enviarResumo = async () => {
    const texto = [
      `*Meu ponto – ${mesTitulo}*`,
      `Trabalhei: ${duracao(res.trabalhadoMin)}`,
      `Previsto: ${duracao(res.esperadoMin)}`,
      `Saldo do mês: ${sinal(res.saldoMin)}`,
      res.folgas ? `Folgas usando o banco: ${res.folgas}` : '',
      `Banco de horas: ${sinal(bancoFim)}`,
    ].filter(Boolean).join('\n')
    if (navigator.share) {
      try { await navigator.share({ text: texto }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank')
  }

  return (
    <section className="tela">
      <header className="topo mes-nav">
        <button className="icone" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft size={24} /></button>
        <h1>{mesTitulo}</h1>
        <button className="icone" onClick={() => mudar(1)} aria-label="Próximo mês"><ChevronRight size={24} /></button>
      </header>

      <div className="cartao">
        <div className="titulo-cartao"><span>Banco de horas no fim do mês</span><Ajuda chave="banco" /></div>
        <p className={`frase-banco ${bancoFim < 0 ? 'neg' : bancoFim > 0 ? 'pos' : ''}`}>{fraseBanco(bancoFim)}</p>
        <GraficoBanco pontos={pontos} />
      </div>

      <div className="resumo">
        <div><span>Trabalhou</span><strong>{duracao(res.trabalhadoMin)}</strong></div>
        <div><span>Previsto</span><strong>{duracao(res.esperadoMin)}</strong></div>
        <div>
          <span>Saldo do mês</span>
          <strong className={res.saldoMin < 0 ? 'neg' : res.saldoMin > 0 ? 'pos' : ''}>{sinal(res.saldoMin)}</strong>
        </div>
        <div>
          <span>Esqueceu de registrar</span>
          <strong className={res.diasSemRegistro ? 'alerta-txt' : ''}>{res.diasSemRegistro} {res.diasSemRegistro === 1 ? 'dia' : 'dias'}</strong>
        </div>
      </div>

      <div className="segmentado">
        <button className={modo === 'calendario' ? 'ativo' : ''} onClick={() => setModo('calendario')}>
          <CalendarDays size={16} aria-hidden /> Calendário
        </button>
        <button className={modo === 'lista' ? 'ativo' : ''} onClick={() => setModo('lista')}>
          <List size={16} aria-hidden /> Lista
        </button>
      </div>

      {modo === 'calendario' ? (
        <div className="cartao">
          <Calendario dias={dias} hoje={hoje} inicio={config.inicio} abrir={editar} />
          <ul className="legenda">
            {LEGENDA.map((l) => <li key={l.s}><i className={`s-${l.s}`} />{l.rotulo}</li>)}
          </ul>
          <p className="nota">Toque em um dia para ver ou corrigir.</p>
        </div>
      ) : (
        <Lista dias={dias} hoje={hoje} inicio={config.inicio} editar={editar} />
      )}

      <div className="acoes duas">
        <button className="sec" onClick={enviarResumo}><MessageCircle size={18} aria-hidden />Enviar resumo</button>
        <button className="principal" onClick={exportar} disabled={gerando}>
          {gerando ? <Loader2 size={18} className="girando" aria-hidden /> : <FileSpreadsheet size={18} aria-hidden />}
          {gerando ? 'Gerando…' : 'Baixar Excel'}
        </button>
      </div>
    </section>
  )
}

function Lista({ dias, hoje, inicio, editar }: { dias: ResultadoDia[]; hoje: string; inicio: string; editar: (d: string) => void }) {
  return (
    <ul className="dias">
      {dias.map((d) => {
        const s = situacaoDoDia(d, hoje, inicio)
        const reg = d.registro
        let detalhe = ''
        if (reg?.tipo === 'folga') detalhe = 'Folga usando o banco'
        else if (reg?.batidas.length) detalhe = reg.batidas.join(' · ')
        else if (reg?.tipo === 'abonado') detalhe = 'Abonado'
        else if (d.feriado) detalhe = d.feriado
        else if (!d.util) detalhe = 'Folga'
        else if (s === 'sem-registro') detalhe = 'Esqueceu de registrar'
        const classes = ['dia', `s-${s}`, d.data === hoje && 'hoje', (d.data > hoje || d.data < inicio) && 'apagado'].filter(Boolean).join(' ')
        return (
          <li key={d.data}>
            <button className={classes} onClick={() => editar(d.data)}>
              <span className="data"><strong>{d.data.slice(8)}</strong><small>{nomeDia(d.data, true)}</small></span>
              <span className="detalhe">{detalhe}{reg?.obs && <small>{reg.obs}</small>}</span>
              <span className={`saldo ${d.saldoMin === null ? '' : d.saldoMin < 0 ? 'neg' : d.saldoMin > 0 ? 'pos' : ''}`}>
                {d.saldoMin === null ? (reg?.batidas.length ? '…' : '') : formatarMin(d.saldoMin, true)}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
