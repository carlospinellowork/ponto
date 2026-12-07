import type { Dados, Registro } from '../lib/tipos'
import { LogIn, LogOut, Pencil, Undo2 } from 'lucide-react'
import { andamentoDoDia, calcularDia, saldoBanco } from '../lib/calculo'
import { agoraHHMM, dataISO, deISO, formatarMin, horaDoDia, nomeDia, nomeMes, paraMinutos } from '../lib/tempo'
import { rotuloBatida } from './rotulos'

interface Props {
  dados: Dados
  agora: Date
  salvarRegistro: (data: string, reg: Registro | null) => void
  editar: () => void
}

function ontem(iso: string): string {
  const d = deISO(iso)
  d.setDate(d.getDate() - 1)
  return dataISO(d)
}

export default function Hoje({ dados, agora, salvarRegistro, editar }: Props) {
  const { config } = dados
  const hoje = dataISO(agora)
  const reg = dados.registros[hoje]
  const dia = calcularDia(hoje, reg, config)
  const bancoAntes = saldoBanco(dados, ontem(hoje))
  const banco = saldoBanco(dados)
  const agoraMin = paraMinutos(agoraHHMM(agora))!
  const andamento = andamentoDoDia(hoje, reg, config, bancoAntes, agoraMin)
  const batidas = reg?.tipo === 'folga' ? [] : (reg?.batidas ?? [])
  const proxima = rotuloBatida(config.modo, batidas.length)

  const bater = () => {
    const base: Registro = reg && reg.tipo !== 'folga' ? reg : { data: hoje, tipo: 'trabalho', batidas: [] }
    salvarRegistro(hoje, { ...base, batidas: [...base.batidas, agoraHHMM(new Date())] })
  }

  const desfazer = () => {
    if (!reg || !reg.batidas.length) return
    const resto = reg.batidas.slice(0, -1)
    salvarRegistro(hoje, resto.length || reg.obs || reg.tipo !== 'trabalho' ? { ...reg, batidas: resto } : null)
  }

  // Banco negativo: não sugere mais que 2h extras no dia (limite da CLT)
  const LIMITE_EXTRA = 120
  const extraParaZerar = andamento ? andamento.saidaZerarBancoMin - andamento.saidaJornadaMin : 0
  const limitado = extraParaZerar > LIMITE_EXTRA
  const saidaZerar = andamento && extraParaZerar !== 0
    ? Math.max(
        andamento.saidaJornadaMin + Math.min(extraParaZerar, LIMITE_EXTRA),
        paraMinutos(batidas[batidas.length - 1] ?? agoraHHMM(agora)) ?? 0,
      )
    : null

  return (
    <section className="tela">
      <header className="topo">
        <h1>{nomeDia(hoje)}, {agora.getDate()} de {nomeMes(agora.getMonth())}</h1>
        <p className="sub">
          {reg?.tipo === 'folga' ? 'Folga usando o banco'
            : reg?.tipo === 'abonado' ? 'Feriado / abonado'
            : dia.util ? `Dia útil · jornada ${formatarMin(config.jornadaMin)}`
            : 'Folga fixa · o que trabalhar vai para o banco'}
        </p>
      </header>

      <div className="cartao banco">
        <span className="rotulo">Banco de horas</span>
        <strong className={banco < 0 ? 'neg' : banco > 0 ? 'pos' : ''}>{formatarMin(banco, true)}</strong>
      </div>

      {reg?.tipo !== 'folga' && (
        <>
          <button className="bater" onClick={bater}>
            <span className="bater-rotulo">{batidas.length % 2 === 0 ? <LogIn size={24} aria-hidden /> : <LogOut size={24} aria-hidden />}{proxima}</span>
            <small>{agoraHHMM(agora)}</small>
          </button>

          {batidas.length > 0 && (
            <ul className="batidas">
              {batidas.map((b, i) => (
                <li key={i}>
                  <span>{rotuloBatida(config.modo, i)}</span>
                  <strong>{b}</strong>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {andamento && (
        <div className="cartao previsao">
          {batidas.length > 0 && (
            <div className="linha">
              <span>Trabalhado até agora</span>
              <strong>{formatarMin(andamento.trabalhadoAgoraMin)}</strong>
            </div>
          )}
          <div className="linha">
            <span>{batidas.length ? 'Cumpre a jornada às' : 'Se entrar agora, cumpre às'}</span>
            <strong>{horaDoDia(andamento.saidaJornadaMin)}</strong>
          </div>
          {saidaZerar !== null && (
            <div className="linha">
              <span>{bancoAntes > 0 ? 'Usando o banco, pode sair às' : limitado ? 'Recuperando 2h (máximo do dia)' : 'Para zerar o banco, sai às'}</span>
              <strong>{horaDoDia(saidaZerar)}</strong>
            </div>
          )}
          {andamento.almocoPrevistoMin > 0 && (
            <p className="nota">Inclui {formatarMin(andamento.almocoPrevistoMin)} de almoço.</p>
          )}
        </div>
      )}

      {dia.completo && (
        <div className="cartao previsao">
          <div className="linha"><span>Trabalhado hoje</span><strong>{formatarMin(dia.trabalhadoMin)}</strong></div>
          {dia.almocoDescontadoMin > 0 && (
            <div className="linha"><span>Almoço descontado</span><strong>{formatarMin(dia.almocoDescontadoMin)}</strong></div>
          )}
          <div className="linha">
            <span>Saldo do dia</span>
            <strong className={dia.saldoMin! < 0 ? 'neg' : dia.saldoMin! > 0 ? 'pos' : ''}>{formatarMin(dia.saldoMin!, true)}</strong>
          </div>
        </div>
      )}

      <div className="acoes">
        {reg && reg.batidas.length > 0 && reg.tipo !== 'folga' && (
          <button className="sec" onClick={desfazer}><Undo2 size={16} aria-hidden />Desfazer última</button>
        )}
        <button className="sec" onClick={editar}><Pencil size={16} aria-hidden />Editar o dia</button>
      </div>
    </section>
  )
}
