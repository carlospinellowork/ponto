import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock } from 'lucide-react'
import type { Config, ModoBatidas } from '../lib/tipos'
import { dataISO, formatarMin, nomesDias, paraMinutos } from '../lib/tempo'
import { duracao } from '../lib/frases'

interface Props {
  config: Config
  temRegistros: boolean
  concluir: (config: Config) => void
  cancelar?: () => void
}

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]
const HORAS = [8 * 60, 7 * 60 + 20, 6 * 60, 4 * 60]
type Almoco = '60' | '30' | '0' | 'quatro'
const ALMOCOS: { valor: Almoco; rotulo: string; sub: string }[] = [
  { valor: '60', rotulo: '1 hora', sub: 'o app desconta sozinho' },
  { valor: '30', rotulo: '30 minutos', sub: 'o app desconta sozinho' },
  { valor: '0', rotulo: 'Não tenho almoço', sub: 'nada é descontado' },
  { valor: 'quatro', rotulo: 'Quero registrar a saída e a volta', sub: 'você toca no botão 4 vezes por dia' },
]

export default function BoasVindas({ config, temRegistros, concluir, cancelar }: Props) {
  const [passo, setPasso] = useState(0)
  const [jornada, setJornada] = useState(config.jornadaMin)
  const [outra, setOutra] = useState(!HORAS.includes(config.jornadaMin))
  const [dias, setDias] = useState(config.diasUteis)
  const [almoco, setAlmoco] = useState<Almoco>(
    config.modo === 'quatro_batidas' ? 'quatro' : config.almocoMin === 0 ? '0' : config.almocoMin === 30 ? '30' : '60',
  )
  const [temSaldo, setTemSaldo] = useState(config.saldoInicialMin !== 0)
  const [saldoNeg, setSaldoNeg] = useState(config.saldoInicialMin < 0)
  const [saldo, setSaldo] = useState(formatarMin(Math.abs(config.saldoInicialMin)))

  const TOTAL = 5
  const alternar = (d: number) => setDias((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()))
  const podeAvancar = passo !== 2 || dias.length > 0

  const terminar = () => {
    const modo: ModoBatidas = almoco === 'quatro' ? 'quatro_batidas' : 'entrada_saida'
    const s = temSaldo ? (paraMinutos(saldo) ?? 0) : 0
    concluir({
      ...config,
      jornadaMin: jornada,
      jornadaDia: {},
      diasUteis: dias,
      modo,
      almocoMin: almoco === 'quatro' ? config.almocoMin : Number(almoco),
      saldoInicialMin: saldoNeg ? -s : s,
      inicio: temRegistros ? config.inicio : dataISO(new Date()),
      configurado: true,
    })
  }

  return (
    <div className="boas-vindas">
      {passo > 0 && (
        <div className="passos" aria-label={`Passo ${passo} de ${TOTAL - 1}`}>
          {Array.from({ length: TOTAL - 1 }, (_, i) => <i key={i} className={i < passo ? 'feito' : ''} />)}
        </div>
      )}

      <div className="bv-conteudo">
        {passo === 0 && (
          <div className="bv-inicio">
            <div className="bv-logo"><Clock size={56} aria-hidden /></div>
            <h1>Bem-vindo ao Ponto</h1>
            <p>Ele conta suas horas de trabalho e mostra se você está devendo ou tem horas sobrando.</p>
            <p>São só <b>4 perguntas rápidas</b>. Tudo fica salvo apenas no seu celular.</p>
          </div>
        )}

        {passo === 1 && (
          <>
            <h2>Quantas horas você trabalha por dia?</h2>
            <p className="nota">Sem contar o almoço.</p>
            <div className="opcoes">
              {HORAS.map((h) => (
                <button key={h} className={!outra && jornada === h ? 'ativo' : ''} onClick={() => { setOutra(false); setJornada(h) }}>
                  {duracao(h)}
                </button>
              ))}
              <button className={outra ? 'ativo' : ''} onClick={() => setOutra(true)}>Outro</button>
            </div>
            {outra && (
              <label className="campo">
                <span>Horas por dia</span>
                <input type="time" value={formatarMin(jornada)} onChange={(e) => { const m = paraMinutos(e.target.value); if (m) setJornada(m) }} />
              </label>
            )}
          </>
        )}

        {passo === 2 && (
          <>
            <h2>Em quais dias você trabalha?</h2>
            <p className="nota">Toque para marcar ou desmarcar.</p>
            <div className="opcoes lista">
              {ORDEM_DIAS.map((d) => (
                <button key={d} className={dias.includes(d) ? 'ativo' : ''} onClick={() => alternar(d)} aria-pressed={dias.includes(d)}>
                  {dias.includes(d) && <Check size={18} aria-hidden />}{nomesDias[d]}
                </button>
              ))}
            </div>
            <p className="nota">{dias.length ? <>Isso dá <b>{duracao(dias.length * jornada)} por semana</b>.</> : 'Marque pelo menos um dia.'}</p>
          </>
        )}

        {passo === 3 && (
          <>
            <h2>Como é o seu almoço?</h2>
            <div className="opcoes lista">
              {ALMOCOS.map((a) => (
                <button key={a.valor} className={almoco === a.valor ? 'ativo' : ''} onClick={() => setAlmoco(a.valor)}>
                  <span className="op-texto"><b>{a.rotulo}</b><small>{a.sub}</small></span>
                </button>
              ))}
            </div>
          </>
        )}

        {passo === 4 && (
          <>
            <h2>Você já tem horas acumuladas?</h2>
            <p className="nota">Se a empresa já te deve horas (ou você deve a ela), coloque aqui.</p>
            <div className="opcoes lista">
              <button className={!temSaldo ? 'ativo' : ''} onClick={() => setTemSaldo(false)}>Não, começar do zero</button>
              <button className={temSaldo && !saldoNeg ? 'ativo' : ''} onClick={() => { setTemSaldo(true); setSaldoNeg(false) }}>Sim, tenho horas sobrando</button>
              <button className={temSaldo && saldoNeg ? 'ativo' : ''} onClick={() => { setTemSaldo(true); setSaldoNeg(true) }}>Sim, estou devendo horas</button>
            </div>
            {temSaldo && (
              <label className="campo">
                <span>Quantas horas? (ex.: 05:30)</span>
                <input type="text" inputMode="numeric" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="00:00" />
              </label>
            )}
          </>
        )}
      </div>

      <div className="bv-rodape">
        {passo > 0 ? (
          <button className="sec" onClick={() => setPasso(passo - 1)}><ArrowLeft size={18} aria-hidden />Voltar</button>
        ) : cancelar ? (
          <button className="sec" onClick={cancelar}>Cancelar</button>
        ) : <span />}
        {passo < TOTAL - 1 ? (
          <button className="principal" disabled={!podeAvancar} onClick={() => setPasso(passo + 1)}>
            {passo === 0 ? 'Começar' : 'Próximo'}<ArrowRight size={18} aria-hidden />
          </button>
        ) : (
          <button className="principal" onClick={terminar}><Check size={18} aria-hidden />Pronto, começar a usar</button>
        )}
      </div>
    </div>
  )
}
