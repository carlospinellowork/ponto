import { useState } from 'react'
import { Plus, Save, Trash2, X } from 'lucide-react'
import type { Dados, Registro, TipoDia } from '../lib/tipos'
import { calcularDia } from '../lib/calculo'
import { dataBR, formatarMin, nomeDia, paraMinutos } from '../lib/tempo'
import { rotuloBatida } from './rotulos'

interface Props {
  data: string
  dados: Dados
  fechar: () => void
  salvar: (reg: Registro | null) => void
}

const TIPOS: { valor: TipoDia; rotulo: string }[] = [
  { valor: 'trabalho', rotulo: 'Trabalho' },
  { valor: 'folga', rotulo: 'Folga (banco)' },
  { valor: 'abonado', rotulo: 'Feriado / abonado' },
]

export default function EditarDia({ data, dados, fechar, salvar }: Props) {
  const { config } = dados
  const original = dados.registros[data]
  const [tipo, setTipo] = useState<TipoDia>(original?.tipo ?? 'trabalho')
  const [batidas, setBatidas] = useState<string[]>(original?.batidas ?? [])
  const [almoco, setAlmoco] = useState(original?.almocoMin !== undefined ? formatarMin(original.almocoMin) : '')
  const [obs, setObs] = useState(original?.obs ?? '')

  const almocoMin = almoco ? paraMinutos(almoco) ?? undefined : undefined
  const rascunho: Registro = {
    data, tipo, batidas: tipo === 'folga' ? [] : batidas.filter(Boolean), almocoMin, obs: obs.trim() || undefined,
  }
  const previa = calcularDia(data, rascunho, config)

  const mudar = (i: number, v: string) => setBatidas((b) => b.map((x, j) => (j === i ? v : x)))
  const remover = (i: number) => setBatidas((b) => b.filter((_, j) => j !== i))

  return (
    <div className="fundo" onClick={fechar}>
      <div className="folha" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Editar dia">
        <header>
          <h2>{nomeDia(data)}, {dataBR(data)}</h2>
          <button className="icone" onClick={fechar} aria-label="Fechar"><X size={22} /></button>
        </header>

        <div className="segmentado">
          {TIPOS.map((t) => (
            <button key={t.valor} className={tipo === t.valor ? 'ativo' : ''} onClick={() => setTipo(t.valor)}>{t.rotulo}</button>
          ))}
        </div>

        {tipo === 'folga' ? (
          <p className="nota">Desconta {formatarMin(previa.esperadoMin)} do banco{previa.esperadoMin === 0 ? ' (dia já é folga fixa)' : ''}.</p>
        ) : (
          <>
            <ul className="editar-batidas">
              {batidas.map((b, i) => (
                <li key={i}>
                  <label>{rotuloBatida(config.modo, i)}</label>
                  <input type="time" value={b} onChange={(e) => mudar(i, e.target.value)} />
                  <button className="icone" onClick={() => remover(i)} aria-label="Remover batida"><X size={20} /></button>
                </li>
              ))}
            </ul>
            <button className="sec" onClick={() => setBatidas((b) => [...b, ''])}><Plus size={16} aria-hidden />Adicionar batida</button>

            {config.modo === 'entrada_saida' && (
              <label className="campo">
                <span>Almoço neste dia <small>(vazio = padrão {formatarMin(config.almocoMin)})</small></span>
                <input type="time" value={almoco} onChange={(e) => setAlmoco(e.target.value)} />
              </label>
            )}
          </>
        )}

        <label className="campo">
          <span>Observação</span>
          <input type="text" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: médico, hora extra autorizada" />
        </label>

        <div className="cartao previsao">
          <div className="linha"><span>Trabalhado</span><strong>{formatarMin(previa.trabalhadoMin)}</strong></div>
          <div className="linha"><span>Esperado</span><strong>{formatarMin(previa.esperadoMin)}</strong></div>
          <div className="linha">
            <span>Saldo do dia</span>
            <strong className={previa.saldoMin !== null && previa.saldoMin < 0 ? 'neg' : previa.saldoMin ? 'pos' : ''}>
              {previa.saldoMin === null ? 'dia em aberto' : formatarMin(previa.saldoMin, true)}
            </strong>
          </div>
        </div>

        <div className="acoes">
          {original && <button className="perigo" onClick={() => confirm('Apagar o registro deste dia?') && salvar(null)}><Trash2 size={16} aria-hidden />Apagar</button>}
          <button className="principal" onClick={() => salvar(rascunho)}><Save size={16} aria-hidden />Salvar</button>
        </div>
      </div>
    </div>
  )
}
