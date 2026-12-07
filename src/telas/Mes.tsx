import { useState } from 'react'
import { ChevronLeft, ChevronRight, FileSpreadsheet, Loader2 } from 'lucide-react'
import type { Dados } from '../lib/tipos'
import { calcularDia, resumir, saldoBanco } from '../lib/calculo'
import { diasDoMes, formatarMin, nomeDia, nomeMes } from '../lib/tempo'
import { compartilharOuBaixar } from '../lib/armazenamento'

interface Props {
  dados: Dados
  hoje: string
  editar: (data: string) => void
}

export default function Mes({ dados, hoje, editar }: Props) {
  const [ano0, mes0] = hoje.split('-').map(Number)
  const [ref, setRef] = useState({ ano: ano0, mes: mes0 - 1 })
  const [gerando, setGerando] = useState(false)

  const datas = diasDoMes(ref.ano, ref.mes)
  const dias = datas.map((d) => calcularDia(d, dados.registros[d], dados.config))
  const res = resumir(dias.filter((d) => d.data >= dados.config.inicio), hoje)
  const bancoFim = saldoBanco(dados, datas[datas.length - 1])

  const mudar = (delta: number) =>
    setRef(({ ano, mes }) => {
      const m = mes + delta
      return { ano: ano + Math.floor(m / 12), mes: ((m % 12) + 12) % 12 }
    })

  const exportar = async () => {
    setGerando(true)
    try {
      const nome = `ponto-${ref.ano}-${String(ref.mes + 1).padStart(2, '0')}.xlsx`
      const { gerarExcel } = await import('../lib/excel')
      await compartilharOuBaixar(nome, gerarExcel(dados, datas[0], datas[datas.length - 1]))
    } finally {
      setGerando(false)
    }
  }

  return (
    <section className="tela">
      <header className="topo mes-nav">
        <button className="icone" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft size={24} /></button>
        <h1>{nomeMes(ref.mes)} {ref.ano}</h1>
        <button className="icone" onClick={() => mudar(1)} aria-label="Próximo mês"><ChevronRight size={24} /></button>
      </header>

      <div className="resumo">
        <div><span>Trabalhado</span><strong>{formatarMin(res.trabalhadoMin)}</strong></div>
        <div><span>Esperado</span><strong>{formatarMin(res.esperadoMin)}</strong></div>
        <div>
          <span>Saldo do mês</span>
          <strong className={res.saldoMin < 0 ? 'neg' : res.saldoMin > 0 ? 'pos' : ''}>{formatarMin(res.saldoMin, true)}</strong>
        </div>
        <div>
          <span>Banco no fim</span>
          <strong className={bancoFim < 0 ? 'neg' : bancoFim > 0 ? 'pos' : ''}>{formatarMin(bancoFim, true)}</strong>
        </div>
      </div>

      <button className="principal" onClick={exportar} disabled={gerando}>
        {gerando ? <Loader2 size={18} className="girando" aria-hidden /> : <FileSpreadsheet size={18} aria-hidden />}
        {gerando ? 'Gerando…' : 'Exportar Excel do mês'}
      </button>

      <ul className="dias">
        {dias.map((d) => {
          const futuro = d.data > hoje
          const antesInicio = d.data < dados.config.inicio
          const reg = d.registro
          let detalhe = ''
          if (reg?.tipo === 'folga') detalhe = 'Folga usando o banco'
          else if (reg?.tipo === 'abonado' && !reg.batidas.length) detalhe = 'Feriado / abonado'
          else if (reg?.batidas.length) detalhe = reg.batidas.join(' · ')
          else if (!d.util) detalhe = 'Folga fixa'
          else if (d.semRegistro && !futuro && !antesInicio) detalhe = 'Sem registro'

          const classes = ['dia', d.data === hoje && 'hoje', (futuro || antesInicio) && 'apagado', !d.util && !reg && 'folga-fixa',
            d.semRegistro && !futuro && !antesInicio && d.data !== hoje && 'alerta'].filter(Boolean).join(' ')
          return (
            <li key={d.data}>
              <button className={classes} onClick={() => editar(d.data)}>
                <span className="data">
                  <strong>{d.data.slice(8)}</strong>
                  <small>{nomeDia(d.data, true)}</small>
                </span>
                <span className="detalhe">
                  {detalhe}
                  {reg?.obs && <small>{reg.obs}</small>}
                </span>
                <span className={`saldo ${d.saldoMin === null ? '' : d.saldoMin < 0 ? 'neg' : d.saldoMin > 0 ? 'pos' : ''}`}>
                  {d.saldoMin === null ? (reg?.batidas.length ? '…' : '') : formatarMin(d.saldoMin, true)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {res.diasSemRegistro > 0 && (
        <p className="nota">Dias úteis sem registro não entram no banco. Toque no dia para lançar as batidas ou marcar folga.</p>
      )}
    </section>
  )
}
