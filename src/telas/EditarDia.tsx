import { useState } from 'react'
import { Plus, Save, Trash2, X } from 'lucide-react'
import type { Dados, Registro, TipoDia } from '../lib/tipos'
import { calcularDia } from '../lib/calculo'
import { dataBR, dataISO, formatarMin, nomeDia, paraMinutos } from '../lib/tempo'
import { duracao, fraseSaldoDia } from '../lib/frases'
import { rotuloBatida } from './rotulos'
import Folha from '../componentes/Folha'
import Ajuda from '../componentes/Ajuda'

interface Props {
  data: string
  dados: Dados
  fechar: () => void
  salvar: (reg: Registro | null) => void
}

const TIPOS: { valor: TipoDia; rotulo: string }[] = [
  { valor: 'trabalho', rotulo: 'Trabalhei' },
  { valor: 'folga', rotulo: 'Folga (banco)' },
  { valor: 'abonado', rotulo: 'Feriado / atestado' },
]

export default function EditarDia({ data, dados, fechar, salvar }: Props) {
  const { config } = dados
  const original = dados.registros[data]
  const [tipo, setTipo] = useState<TipoDia>(original?.tipo ?? 'trabalho')
  const [batidas, setBatidas] = useState<string[]>(original?.batidas.length ? original.batidas : ['', ''])
  const [almoco, setAlmoco] = useState(original?.almocoMin !== undefined ? formatarMin(original.almocoMin) : '')
  const [obs, setObs] = useState(original?.obs ?? '')

  const almocoMin = almoco ? paraMinutos(almoco) ?? undefined : undefined
  const rascunho: Registro = {
    data, tipo, batidas: tipo === 'folga' ? [] : batidas.filter(Boolean), almocoMin, obs: obs.trim() || undefined,
  }
  const previa = calcularDia(data, rascunho, config)
  const semJornada = calcularDia(data, undefined, config)

  const mudar = (i: number, v: string) => setBatidas((b) => b.map((x, j) => (j === i ? v : x)))
  const remover = (i: number) => setBatidas((b) => b.filter((_, j) => j !== i))
  const vazio = tipo === 'trabalho' && rascunho.batidas.length === 0

  return (
    <Folha titulo={`${nomeDia(data)}, ${dataBR(data)}`} fechar={fechar}>
      {semJornada.feriado && <p className="nota">Feriado: {semJornada.feriado}. Tudo o que trabalhar vira hora a mais.</p>}
      {!semJornada.feriado && !semJornada.util && <p className="nota">Dia de folga. Tudo o que trabalhar vira hora a mais.</p>}

      <div className="titulo-cartao"><span>O que aconteceu nesse dia?</span>
        <Ajuda chave={tipo === 'abonado' ? 'abonado' : 'folga'} />
      </div>
      <div className="segmentado">
        {TIPOS.map((t) => (
          <button key={t.valor} className={tipo === t.valor ? 'ativo' : ''} onClick={() => setTipo(t.valor)}>{t.rotulo}</button>
        ))}
      </div>

      {tipo === 'folga' ? (
        <p className="nota">
          {semJornada.esperadoMin ? `Vai descontar ${duracao(semJornada.esperadoMin)} do seu banco de horas.` : 'Esse dia já não tem jornada, então nada é descontado.'}
        </p>
      ) : (
        <>
          <ul className="editar-batidas">
            {batidas.map((b, i) => (
              <li key={i}>
                <label htmlFor={`b${i}`}>{rotuloBatida(config.modo, i)}</label>
                <input id={`b${i}`} type="time" value={b} onChange={(e) => mudar(i, e.target.value)} />
                <button className="icone" onClick={() => remover(i)} aria-label={`Remover ${rotuloBatida(config.modo, i)}`}><X size={20} /></button>
              </li>
            ))}
          </ul>
          <button className="sec" onClick={() => setBatidas((b) => [...b, ''])}><Plus size={16} aria-hidden />Adicionar horário</button>

          {config.modo === 'entrada_saida' && (
            <label className="campo">
              <span className="com-ajuda">Almoço neste dia <small>(vazio = {duracao(config.almocoMin)})</small><Ajuda chave="almoco" /></span>
              <input type="time" value={almoco} onChange={(e) => setAlmoco(e.target.value)} />
            </label>
          )}
        </>
      )}

      <label className="campo">
        <span>Anotação (opcional)</span>
        <input type="text" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: médico, reunião até tarde" />
      </label>

      {!vazio && (
        <div className="cartao previsao">
          <div className="linha"><span>Trabalhou</span><strong>{duracao(previa.trabalhadoMin)}</strong></div>
          <div className="linha"><span>Precisava</span><strong>{duracao(previa.esperadoMin)}</strong></div>
          <div className="linha">
            <span>Resultado</span>
            <strong className={previa.saldoMin !== null && previa.saldoMin < 0 ? 'neg' : previa.saldoMin ? 'pos' : ''}>
              {previa.saldoMin === null ? 'falta a saída' : tipo === 'folga' ? (previa.saldoMin ? `−${duracao(previa.saldoMin)} do banco` : 'nada descontado') : fraseSaldoDia(previa.saldoMin, data === dataISO(new Date()))}
            </strong>
          </div>
        </div>
      )}

      <div className="acoes">
        {original && <button className="perigo" onClick={() => confirm('Apagar tudo o que foi registrado neste dia?') && salvar(null)}><Trash2 size={16} aria-hidden />Apagar</button>}
        <button className="principal" disabled={vazio && !obs.trim()} onClick={() => salvar(vazio && !obs.trim() ? null : rascunho)}>
          <Save size={16} aria-hidden />Salvar
        </button>
      </div>
    </Folha>
  )
}
