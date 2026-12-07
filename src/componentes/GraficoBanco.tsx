import { duracao } from '../lib/frases'

interface Props {
  /** Banco ao fim de cada dia, em ordem */
  pontos: { data: string; bancoMin: number }[]
}

const L = 320
const A = 120
const M = 6

/** Linha do banco de horas ao longo do mês */
export default function GraficoBanco({ pontos }: Props) {
  if (pontos.length < 2) return <p className="nota">O gráfico aparece quando o mês tiver pelo menos dois dias registrados até hoje.</p>

  const valores = pontos.map((p) => p.bancoMin)
  const max = Math.max(60, ...valores)
  const min = Math.min(-60, ...valores)
  const x = (i: number) => M + (i * (L - 2 * M)) / (pontos.length - 1)
  const y = (v: number) => M + ((max - v) * (A - 2 * M)) / (max - min)
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.bancoMin).toFixed(1)}`).join(' ')
  const zero = y(0)
  const area = `${linha} L${x(pontos.length - 1).toFixed(1)},${zero.toFixed(1)} L${x(0).toFixed(1)},${zero.toFixed(1)} Z`
  const ultimo = pontos[pontos.length - 1].bancoMin

  return (
    <figure className="grafico">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Banco de horas no mês, terminando em ${ultimo < 0 ? 'menos ' : ''}${duracao(ultimo)}`}>
        <defs>
          <clipPath id="acima"><rect x="0" y="0" width={L} height={zero} /></clipPath>
          <clipPath id="abaixo"><rect x="0" y={zero} width={L} height={A - zero} /></clipPath>
        </defs>
        <path d={area} className="g-area-pos" clipPath="url(#acima)" />
        <path d={area} className="g-area-neg" clipPath="url(#abaixo)" />
        <line x1={M} x2={L - M} y1={zero} y2={zero} className="g-zero" />
        <path d={linha} className="g-linha" />
        <circle cx={x(pontos.length - 1)} cy={y(ultimo)} r="4" className={ultimo < 0 ? 'g-ponto neg' : 'g-ponto'} />
      </svg>
      <figcaption>
        <span>dia {Number(pontos[0].data.slice(8))}</span>
        <span>linha do meio = banco zerado</span>
        <span>dia {Number(pontos[pontos.length - 1].data.slice(8))}</span>
      </figcaption>
    </figure>
  )
}
