import type { ResultadoDia } from '../lib/calculo'
import { diaDaSemana } from '../lib/tempo'
import { duracao } from '../lib/frases'

interface Props {
  dias: ResultadoDia[]
  hoje: string
  inicio: string
  abrir: (data: string) => void
}

const CABECALHO = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

export type Situacao = 'mais' | 'menos' | 'certo' | 'folga-banco' | 'sem-jornada' | 'sem-registro' | 'aberto' | 'vazio'

export function situacaoDoDia(d: ResultadoDia, hoje: string, inicio: string): Situacao {
  const reg = d.registro
  if (reg?.tipo === 'folga') return 'folga-banco'
  if (d.saldoMin !== null && (reg?.batidas.length ?? 0) > 0) return d.saldoMin > 0 ? 'mais' : d.saldoMin < 0 ? 'menos' : 'certo'
  if (reg?.tipo === 'abonado' || d.feriado || !d.util) return 'sem-jornada'
  if (reg?.batidas.length) return 'aberto'
  if (d.semRegistro && d.data < hoje && d.data >= inicio) return 'sem-registro'
  return 'vazio'
}

export const LEGENDA: { s: Situacao; rotulo: string }[] = [
  { s: 'mais', rotulo: 'Fez a mais' },
  { s: 'certo', rotulo: 'Cumpriu certinho' },
  { s: 'menos', rotulo: 'Fez a menos' },
  { s: 'folga-banco', rotulo: 'Folga usando o banco' },
  { s: 'sem-jornada', rotulo: 'Folga / feriado' },
  { s: 'sem-registro', rotulo: 'Esqueceu de registrar' },
]

export default function Calendario({ dias, hoje, inicio, abrir }: Props) {
  const vazios = (diaDaSemana(dias[0].data) + 6) % 7
  return (
    <div className="calendario">
      {CABECALHO.map((c) => <span key={c} className="cal-cab">{c}</span>)}
      {Array.from({ length: vazios }, (_, i) => <span key={`v${i}`} />)}
      {dias.map((d) => {
        const s = situacaoDoDia(d, hoje, inicio)
        const futuro = d.data > hoje
        let rodape = ''
        if (s === 'mais' || s === 'menos') rodape = `${d.saldoMin! > 0 ? '+' : '−'}${duracao(d.saldoMin!)}`
        else if (s === 'certo') rodape = 'ok'
        else if (s === 'folga-banco') rodape = 'folga'
        else if (d.feriado) rodape = 'feriado'
        else if (s === 'aberto') rodape = '…'
        return (
          <button
            key={d.data}
            className={`cal-dia s-${s}${d.data === hoje ? ' hoje' : ''}${futuro ? ' futuro' : ''}`}
            onClick={() => abrir(d.data)}
            aria-label={`Dia ${Number(d.data.slice(8))}${rodape ? `, ${rodape}` : ''}`}
          >
            <strong>{Number(d.data.slice(8))}</strong>
            <small>{rodape}</small>
          </button>
        )
      })}
    </div>
  )
}
