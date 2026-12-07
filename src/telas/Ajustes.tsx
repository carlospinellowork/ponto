import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react'
import type { Config, Dados } from '../lib/tipos'
import { compartilharOuBaixar, dadosVazios, validar } from '../lib/armazenamento'
import { jornadaDaSemana } from '../lib/calculo'
import { feriadosDoAno } from '../lib/feriados'
import { dataBR, dataISO, formatarMin, nomeDia, nomesDias, paraMinutos } from '../lib/tempo'
import { duracao } from '../lib/frases'
import Ajuda from '../componentes/Ajuda'

interface Props {
  dados: Dados
  setDados: Dispatch<SetStateAction<Dados>>
  salvarBackup: () => void
  refazerInicio: () => void
}

/** Segunda primeiro, como no calendário brasileiro */
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]

function Interruptor({ ligado, mudar, children }: { ligado: boolean; mudar: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="interruptor">
      <span>{children}</span>
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => mudar(e.target.checked)} />
      <i aria-hidden />
    </label>
  )
}

export default function Ajustes({ dados, setDados, salvarBackup, refazerInicio }: Props) {
  const { config } = dados
  const hoje = dataISO(new Date())
  const [de, setDe] = useState(config.inicio)
  const [ate, setAte] = useState(hoje)
  const [aviso, setAviso] = useState('')

  const set = (parcial: Partial<Config>) => setDados((d) => ({ ...d, config: { ...d.config, ...parcial } }))
  const setTempo = (campo: 'almocoMin' | 'almocoAcimaDeMin', v: string) => {
    const m = paraMinutos(v)
    if (m !== null) set({ [campo]: m })
  }
  const jornadaTodos = (v: string) => {
    const m = paraMinutos(v)
    if (m !== null && m > 0) set({ jornadaMin: m, jornadaDia: {} })
  }
  const jornadaDoDia = (dia: number, v: string) => {
    const m = paraMinutos(v)
    if (m === null) return
    const jornadaDia = { ...config.jornadaDia }
    if (m === config.jornadaMin) delete jornadaDia[String(dia)]
    else jornadaDia[String(dia)] = m
    set({ jornadaDia })
  }
  const alternarDia = (d: number) =>
    set({ diasUteis: config.diasUteis.includes(d) ? config.diasUteis.filter((x) => x !== d) : [...config.diasUteis, d].sort() })

  const saldoNeg = config.saldoInicialMin < 0
  const setSaldo = (neg: boolean, hhmm: string) => {
    const m = paraMinutos(hhmm) ?? 0
    set({ saldoInicialMin: neg ? -m : m })
  }

  const importar = async (arquivo: File | undefined) => {
    if (!arquivo) return
    try {
      const novo = validar(JSON.parse(await arquivo.text()))
      if (!confirm(`Trocar os dados deste celular pelos da cópia (${Object.keys(novo.registros).length} dias)?`)) return
      setDados(novo)
      setAviso('Cópia restaurada.')
    } catch (e) {
      setAviso(`Não foi possível abrir a cópia: ${(e as Error).message}`)
    }
  }

  const horasSemana = ORDEM_DIAS.reduce((s, d) => s + jornadaDaSemana(d, config), 0)
  const ano = Number(hoje.slice(0, 4))
  const proximos = [...feriadosDoAno(ano, config.feriadosFacultativos), ...feriadosDoAno(ano + 1, config.feriadosFacultativos)]
    .filter(([d]) => d >= hoje).sort(([a], [b]) => a.localeCompare(b)).slice(0, 3)

  return (
    <section className="tela">
      <header className="topo"><h1>Ajustes</h1></header>

      <div className="cartao form">
        <div className="titulo-cartao"><h3>Jornada</h3><Ajuda chave="jornada" /></div>
        <label className="campo">
          <span>Horas por dia (vale para todos os dias)</span>
          <input type="time" value={formatarMin(config.jornadaMin)} onChange={(e) => jornadaTodos(e.target.value)} />
        </label>

        <span className="rotulo-campo">Dias de trabalho (toque no dia para ligar/desligar)</span>
        <ul className="jornada-dias">
          {ORDEM_DIAS.map((d) => {
            const ativo = config.diasUteis.includes(d)
            return (
              <li key={d}>
                <button className={ativo ? 'ativo' : ''} onClick={() => alternarDia(d)} aria-pressed={ativo}>
                  {nomesDias[d]}
                </button>
                {ativo ? (
                  <input type="time" aria-label={`Horas na ${nomesDias[d]}`} value={formatarMin(jornadaDaSemana(d, config))}
                    onChange={(e) => jornadaDoDia(d, e.target.value)} />
                ) : <span className="folga-txt">folga</span>}
              </li>
            )
          })}
        </ul>
        <p className="nota">Total: <b>{duracao(horasSemana)} por semana</b>. Nos dias de folga, tudo o que trabalhar vira hora a mais.</p>
      </div>

      <div className="cartao form">
        <div className="titulo-cartao"><h3>Como você registra</h3><Ajuda chave="almoco" /></div>
        <div className="segmentado">
          <button className={config.modo === 'entrada_saida' ? 'ativo' : ''} onClick={() => set({ modo: 'entrada_saida' })}>Chegada e saída</button>
          <button className={config.modo === 'quatro_batidas' ? 'ativo' : ''} onClick={() => set({ modo: 'quatro_batidas' })}>Com almoço (4)</button>
        </div>
        {config.modo === 'entrada_saida' ? (
          <>
            <label className="campo">
              <span>Tempo de almoço descontado</span>
              <input type="time" value={formatarMin(config.almocoMin)} onChange={(e) => setTempo('almocoMin', e.target.value)} />
            </label>
            <label className="campo">
              <span>Só desconta o almoço se o dia passar de</span>
              <input type="time" value={formatarMin(config.almocoAcimaDeMin)} onChange={(e) => setTempo('almocoAcimaDeMin', e.target.value)} />
            </label>
          </>
        ) : (
          <p className="nota">Você registra a saída e a volta do almoço. O app usa o tempo real do intervalo.</p>
        )}
      </div>

      <div className="cartao form">
        <h3>Feriados</h3>
        <Interruptor ligado={config.feriadosAuto} mudar={(v) => set({ feriadosAuto: v })}>
          Feriados nacionais são folga
        </Interruptor>
        {config.feriadosAuto && (
          <>
            <Interruptor ligado={config.feriadosFacultativos} mudar={(v) => set({ feriadosFacultativos: v })}>
              Também Carnaval e Corpus Christi
            </Interruptor>
            {proximos.length > 0 && (
              <ul className="proximos">
                {proximos.map(([d, nome]) => <li key={d}><span>{nome}</span><small>{nomeDia(d, true)}, {dataBR(d)}</small></li>)}
              </ul>
            )}
            <p className="nota">Feriados da sua cidade ou estado: marque o dia como "Feriado / atestado".</p>
          </>
        )}
      </div>

      <div className="cartao form">
        <div className="titulo-cartao"><h3>Banco de horas</h3><Ajuda chave="banco" /></div>
        <label className="campo">
          <span>Começar a contar em</span>
          <input type="date" value={config.inicio} onChange={(e) => e.target.value && set({ inicio: e.target.value })} />
        </label>
        <label className="campo">
          <span>Horas que você já tinha antes</span>
          <div className="saldo-inicial">
            <select value={saldoNeg ? '-' : '+'} onChange={(e) => setSaldo(e.target.value === '-', formatarMin(Math.abs(config.saldoInicialMin)))}>
              <option value="+">sobrando</option>
              <option value="-">devendo</option>
            </select>
            <input
              key={config.saldoInicialMin} type="text" inputMode="numeric" placeholder="00:00"
              defaultValue={formatarMin(Math.abs(config.saldoInicialMin))}
              onBlur={(e) => setSaldo(saldoNeg, e.target.value)}
            />
          </div>
        </label>
      </div>

      <div className="cartao form">
        <h3>Aparência</h3>
        <div className="segmentado">
          {(['auto', 'claro', 'escuro'] as const).map((t) => (
            <button key={t} className={config.tema === t ? 'ativo' : ''} onClick={() => set({ tema: t })}>
              {t === 'auto' ? 'Automático' : t === 'claro' ? 'Claro' : 'Escuro'}
            </button>
          ))}
        </div>
        <Interruptor ligado={config.letraGrande} mudar={(v) => set({ letraGrande: v })}>Letras maiores</Interruptor>
      </div>

      <div className="cartao form">
        <h3>Planilha (Excel) de um período</h3>
        <div className="periodo">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} aria-label="De" />
          <span>até</span>
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} aria-label="Até" />
        </div>
        <button className="principal" disabled={!de || !ate || de > ate}
          onClick={async () => { const { gerarExcel } = await import('../lib/excel'); await compartilharOuBaixar(`ponto-${de}-a-${ate}.xlsx`, gerarExcel(dados, de, ate)) }}>
          <FileSpreadsheet size={18} aria-hidden />Baixar Excel
        </button>
      </div>

      <div className="cartao form">
        <h3>Cópia de segurança</h3>
        <p className="nota">
          Seus registros ficam só neste celular. Salve uma cópia de vez em quando e guarde no Drive ou mande para você no WhatsApp.
          {config.ultimoBackup ? ` Última cópia: ${dataBR(config.ultimoBackup)}.` : ' Você ainda não salvou nenhuma cópia.'}
        </p>
        <button className="sec" onClick={salvarBackup}><Download size={16} aria-hidden />Salvar cópia</button>
        <label className="sec arquivo">
          <Upload size={16} aria-hidden />Restaurar uma cópia
          <input type="file" accept="application/json,.json" onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {aviso && <p className="nota">{aviso}</p>}
      </div>

      <div className="cartao form">
        <h3>Outros</h3>
        <button className="sec" onClick={refazerInicio}><RotateCcw size={16} aria-hidden />Refazer a configuração inicial</button>
        <button className="perigo" onClick={() => confirm('Apagar todos os registros e ajustes deste celular? Isso não tem volta.') && setDados(dadosVazios())}>
          <Trash2 size={16} aria-hidden />Apagar tudo
        </button>
      </div>
    </section>
  )
}
