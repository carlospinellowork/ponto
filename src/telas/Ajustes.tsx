import { useState, type Dispatch, type SetStateAction } from 'react'
import { Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react'
import type { Config, Dados } from '../lib/tipos'
import { backupJSON, compartilharOuBaixar, dadosVazios, validar } from '../lib/armazenamento'
import { dataISO, formatarMin, nomesDiasCurtos, paraMinutos } from '../lib/tempo'

interface Props {
  dados: Dados
  setDados: Dispatch<SetStateAction<Dados>>
}

/** Segunda primeiro, como no calendário brasileiro */
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]

export default function Ajustes({ dados, setDados }: Props) {
  const { config } = dados
  const [de, setDe] = useState(config.inicio)
  const [ate, setAte] = useState(dataISO(new Date()))
  const [aviso, setAviso] = useState('')

  const set = (parcial: Partial<Config>) => setDados((d) => ({ ...d, config: { ...d.config, ...parcial } }))
  const setTempo = (campo: 'jornadaMin' | 'almocoMin' | 'almocoAcimaDeMin', v: string) => {
    const m = paraMinutos(v)
    if (m !== null) set({ [campo]: m })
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
      if (!confirm(`Substituir os dados atuais por este backup (${Object.keys(novo.registros).length} dias)?`)) return
      setDados(novo)
      setAviso('Backup restaurado.')
    } catch (e) {
      setAviso(`Não foi possível importar: ${(e as Error).message}`)
    }
  }

  const horasSemana = config.diasUteis.length * config.jornadaMin

  return (
    <section className="tela">
      <header className="topo"><h1>Ajustes</h1></header>

      <div className="cartao form">
        <h3>Jornada</h3>
        <label className="campo">
          <span>Horas por dia útil</span>
          <input type="time" value={formatarMin(config.jornadaMin)} onChange={(e) => setTempo('jornadaMin', e.target.value)} />
        </label>

        <span className="rotulo-campo">Dias com jornada</span>
        <div className="dias-semana">
          {ORDEM_DIAS.map((d) => (
            <button key={d} className={config.diasUteis.includes(d) ? 'ativo' : ''} onClick={() => alternarDia(d)}>
              {nomesDiasCurtos[d]}
            </button>
          ))}
        </div>
        <p className="nota">{formatarMin(horasSemana)} por semana. Nos dias desmarcados, tudo o que trabalhar vai para o banco.</p>
      </div>

      <div className="cartao form">
        <h3>Batidas e almoço</h3>
        <div className="segmentado">
          <button className={config.modo === 'entrada_saida' ? 'ativo' : ''} onClick={() => set({ modo: 'entrada_saida' })}>Entrada e saída</button>
          <button className={config.modo === 'quatro_batidas' ? 'ativo' : ''} onClick={() => set({ modo: 'quatro_batidas' })}>4 batidas</button>
        </div>
        {config.modo === 'entrada_saida' ? (
          <>
            <label className="campo">
              <span>Almoço descontado</span>
              <input type="time" value={formatarMin(config.almocoMin)} onChange={(e) => setTempo('almocoMin', e.target.value)} />
            </label>
            <label className="campo">
              <span>Só desconta se o dia passar de</span>
              <input type="time" value={formatarMin(config.almocoAcimaDeMin)} onChange={(e) => setTempo('almocoAcimaDeMin', e.target.value)} />
            </label>
          </>
        ) : (
          <p className="nota">Você bate a saída e a volta do almoço; o app usa o tempo real do intervalo.</p>
        )}
      </div>

      <div className="cartao form">
        <h3>Banco de horas</h3>
        <label className="campo">
          <span>Começar a contar em</span>
          <input type="date" value={config.inicio} onChange={(e) => e.target.value && set({ inicio: e.target.value })} />
        </label>
        <label className="campo">
          <span>Saldo que já tinha antes</span>
          <div className="saldo-inicial">
            <select value={saldoNeg ? '-' : '+'} onChange={(e) => setSaldo(e.target.value === '-', formatarMin(Math.abs(config.saldoInicialMin)))}>
              <option value="+">+</option>
              <option value="-">−</option>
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
        <h3>Exportar Excel por período</h3>
        <div className="periodo">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
          <span>até</span>
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
        <button className="principal" disabled={!de || !ate || de > ate}
          onClick={async () => { const { gerarExcel } = await import('../lib/excel'); await compartilharOuBaixar(`ponto-${de}-a-${ate}.xlsx`, gerarExcel(dados, de, ate)) }}>
          <FileSpreadsheet size={18} aria-hidden />Gerar Excel
        </button>
      </div>

      <div className="cartao form">
        <h3>Backup</h3>
        <p className="nota">Os dados ficam só neste celular. Faça um backup de vez em quando e guarde no Drive ou no WhatsApp.</p>
        <button className="sec" onClick={() => compartilharOuBaixar(`ponto-backup-${dataISO(new Date())}.json`, backupJSON(dados))}>
          <Download size={16} aria-hidden />Salvar backup
        </button>
        <label className="sec arquivo">
          <Upload size={16} aria-hidden />Restaurar backup
          <input type="file" accept="application/json,.json" onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {aviso && <p className="nota">{aviso}</p>}
        <button className="perigo" onClick={() => confirm('Apagar todos os registros e ajustes deste celular?') && setDados(dadosVazios())}>
          <Trash2 size={16} aria-hidden />Apagar tudo
        </button>
      </div>
    </section>
  )
}
