import { useState } from 'react'
import { CalendarHeart, Coffee, LogIn, LogOut, Palmtree, Pencil, Save, TriangleAlert, Utensils } from 'lucide-react'
import type { Dados, Registro } from '../lib/tipos'
import { andamentoDoDia, calcularDia, pendencias, resumoSemana, saldoBanco, type Pendencia } from '../lib/calculo'
import { agoraHHMM, dataISO, deISO, horaDoDia, nomeDia, nomeMes, paraMinutos } from '../lib/tempo'
import { duracao, fraseBanco, fraseSaldoDia } from '../lib/frases'
import { rotuloBatida } from './rotulos'
import Anel from '../componentes/Anel'
import Ajuda from '../componentes/Ajuda'
import { useAviso } from '../componentes/Toast'
import PlanejarFolga from './PlanejarFolga'

interface Props {
  dados: Dados
  agora: Date
  salvarRegistro: (data: string, reg: Registro | null) => void
  editar: (data: string) => void
  salvarBackup: () => void
  adiarBackup: () => void
}

function somarDias(iso: string, n: number): string {
  const d = deISO(iso)
  d.setDate(d.getDate() + n)
  return dataISO(d)
}

const ddmm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`

/** Limite de horas extras por dia sugerido para recuperar banco negativo (CLT) */
const LIMITE_EXTRA = 120

export default function Hoje({ dados, agora, salvarRegistro, editar, salvarBackup, adiarBackup }: Props) {
  const aviso = useAviso()
  const [planejando, setPlanejando] = useState(false)
  const { config } = dados
  const hoje = dataISO(agora)
  const reg = dados.registros[hoje]
  const dia = calcularDia(hoje, reg, config)
  const folgaHoje = reg?.tipo === 'folga'
  const batidas = folgaHoje ? [] : (reg?.batidas ?? [])
  const emAlmoco = config.modo === 'quatro_batidas' && batidas.length === 2 && dia.esperadoMin > 0
  const aberto = batidas.length % 2 === 1
  const semJornada = dia.esperadoMin === 0 && !folgaHoje

  const bancoAntes = saldoBanco(dados, somarDias(hoje, -1))
  const banco = emAlmoco ? bancoAntes : saldoBanco(dados, hoje)
  const agoraMin = paraMinutos(agoraHHMM(agora))!
  const andamento = aberto || batidas.length === 0 ? andamentoDoDia(hoje, reg, config, bancoAntes, agoraMin) : null
  const trabalhadoAgora = aberto && andamento ? andamento.trabalhadoAgoraMin : dia.trabalhadoMin
  const progresso = dia.esperadoMin ? trabalhadoAgora / dia.esperadoMin : 0
  const semana = resumoSemana(dados, hoje, aberto && andamento ? andamento.trabalhadoAgoraMin : emAlmoco ? dia.trabalhadoMin : 0)
  const pend = pendencias(dados, hoje)

  const nRegistros = Object.keys(dados.registros).length
  const lembrarBackup = nRegistros >= 5
    && (!config.ultimoBackup || config.ultimoBackup <= somarDias(hoje, -30))
    && (!config.lembreteBackupApos || hoje >= config.lembreteBackupApos)

  // Saída usando o banco (positivo) ou recuperando até 2h (negativo)
  const extraParaZerar = andamento ? andamento.saidaZerarBancoMin - andamento.saidaJornadaMin : 0
  const limitado = extraParaZerar > LIMITE_EXTRA
  const saidaComBanco = andamento && aberto && extraParaZerar !== 0
    ? Math.max(andamento.saidaJornadaMin + Math.min(extraParaZerar, LIMITE_EXTRA), paraMinutos(batidas[batidas.length - 1]) ?? 0)
    : null

  const bater = () => {
    const hora = agoraHHMM(new Date())
    const base: Registro = reg && reg.tipo !== 'folga' ? reg : { data: hoje, tipo: 'trabalho', batidas: [] }
    const novo = { ...base, batidas: [...base.batidas, hora] }
    salvarRegistro(hoje, novo)
    navigator.vibrate?.(40)
    const desfazer = { rotulo: 'Desfazer', fazer: () => salvarRegistro(hoje, reg ?? null) }
    const r = calcularDia(hoje, novo, config)
    const fechouJornada = r.completo && r.esperadoMin > 0 && r.saldoMin! >= 0
      && !(config.modo === 'quatro_batidas' && novo.batidas.length === 2)
    if (fechouJornada) {
      aviso({ texto: `Jornada cumprida!${r.saldoMin ? ` +${duracao(r.saldoMin)} no banco` : ''}`, tom: 'festa', acao: desfazer })
    } else {
      aviso({ texto: `${rotuloBatida(config.modo, base.batidas.length)} registrada às ${hora}`, acao: desfazer })
    }
  }

  return (
    <section className="tela">
      <header className="topo">
        <h1>{nomeDia(hoje)}, {agora.getDate()} de {nomeMes(agora.getMonth())}</h1>
        <p className="sub">
          {folgaHoje ? 'Folga usando o banco de horas'
            : dia.feriado ? `Feriado: ${dia.feriado}`
            : reg?.tipo === 'abonado' ? 'Dia abonado'
            : semJornada ? 'Dia de folga'
            : `Hoje você precisa trabalhar ${duracao(dia.esperadoMin)}`}
        </p>
      </header>

      {pend.length > 0 && <AvisoPendencia p={pend[0]} total={pend.length} dados={dados} salvarRegistro={salvarRegistro} editar={editar} />}

      {lembrarBackup && (
        <div className="faixa">
          <Save size={20} aria-hidden />
          <div>
            <p>Faz tempo que você não salva uma cópia dos seus registros. Se o celular quebrar, você perde tudo.</p>
            <div className="faixa-acoes">
              <button className="principal pequeno" onClick={salvarBackup}>Salvar cópia</button>
              <button className="sec pequeno" onClick={adiarBackup}>Depois</button>
            </div>
          </div>
        </div>
      )}

      <div className="cartao destaque">
        {folgaHoje ? (
          <div className="vazio">
            <Palmtree size={48} aria-hidden />
            <strong>Aproveite a folga!</strong>
            <span>{duracao(dia.esperadoMin)} saíram do seu banco de horas.</span>
          </div>
        ) : semJornada && batidas.length === 0 ? (
          <div className="vazio">
            <Coffee size={48} aria-hidden />
            <strong>{dia.feriado ?? 'Hoje é folga'}</strong>
            <span>Se precisar trabalhar, registre normalmente: tudo vira hora a mais.</span>
          </div>
        ) : semJornada ? (
          <div className="vazio">
            <strong className="grande">{duracao(trabalhadoAgora)}</strong>
            <span>trabalhadas hoje, tudo vai para o banco</span>
          </div>
        ) : (
          <>
            <Anel progresso={progresso}>
              <strong>{duracao(trabalhadoAgora)}</strong>
              <span>de {duracao(dia.esperadoMin)}</span>
            </Anel>
            <p className="dica">
              {batidas.length === 0 ? <>Toque no botão verde quando <b>chegar ao trabalho</b>.</>
                : emAlmoco ? <><Utensils size={16} aria-hidden /> Bom almoço! Toque no botão quando voltar.</>
                : aberto && progresso >= 1 ? <>Jornada cumprida! O que passar daqui vira hora a mais.</>
                : aberto && andamento ? <>Você pode sair às <b>{horaDoDia(andamento.saidaJornadaMin)}</b></>
                : dia.saldoMin !== null ? <>{fraseSaldoDia(dia.saldoMin)}</>
                : null}
            </p>
          </>
        )}
      </div>

      {!folgaHoje && (
        <button className="bater" onClick={bater}>
          <span className="bater-rotulo">
            {aberto ? <LogOut size={26} aria-hidden /> : <LogIn size={26} aria-hidden />}
            {batidas.length === 0 ? 'Cheguei' : rotuloBatida(config.modo, batidas.length)}
          </span>
          <small>registrar agora, {agoraHHMM(agora)}</small>
        </button>
      )}

      {batidas.length > 0 && (
        <ul className="batidas">
          {batidas.map((b, i) => (
            <li key={i}><span>{rotuloBatida(config.modo, i)}</span><strong>{b}</strong></li>
          ))}
        </ul>
      )}

      <div className="cartao">
        <div className="titulo-cartao"><span>Banco de horas</span><Ajuda chave="banco" /></div>
        <p className={`frase-banco ${banco < 0 ? 'neg' : banco > 0 ? 'pos' : ''}`}>{fraseBanco(banco)}</p>
        {saidaComBanco !== null && (
          <p className="nota">
            {bancoAntes > 0 ? <>Usando essas horas, você pode sair às <b>{horaDoDia(saidaComBanco)}</b>.</>
              : limitado ? <>Para ir recuperando (até 2h por dia), saia às <b>{horaDoDia(saidaComBanco)}</b>.</>
              : <>Para zerar o banco hoje, saia às <b>{horaDoDia(saidaComBanco)}</b>.</>}
          </p>
        )}
      </div>

      {semana.esperadoMin > 0 && (
        <div className="cartao">
          <div className="titulo-cartao"><span>Esta semana</span><Ajuda chave="semana" /></div>
          <div className="barra" aria-hidden>
            <div style={{ width: `${Math.min(100, (semana.trabalhadoMin / semana.esperadoMin) * 100)}%` }} />
          </div>
          <p className="semana-texto">
            <b>{duracao(semana.trabalhadoMin)}</b> de {duracao(semana.esperadoMin)}
            <span>
              {semana.trabalhadoMin >= semana.esperadoMin ? 'semana completa!'
                : semana.diasRestantes ? `faltam ${semana.diasRestantes} ${semana.diasRestantes === 1 ? 'dia' : 'dias'} depois de hoje`
                : 'último dia da semana'}
            </span>
          </p>
        </div>
      )}

      <div className="acoes duas">
        <button className="sec" onClick={() => editar(hoje)}><Pencil size={16} aria-hidden />Corrigir hoje</button>
        <button className="sec" onClick={() => setPlanejando(true)}><CalendarHeart size={16} aria-hidden />Planejar folga</button>
      </div>

      {planejando && (
        <PlanejarFolga
          dados={dados} hoje={hoje} fechar={() => setPlanejando(false)}
          marcar={(data) => {
            salvarRegistro(data, { data, tipo: 'folga', batidas: [] })
            setPlanejando(false)
            aviso({ texto: `Folga marcada para ${nomeDia(data)}, ${ddmm(data)}`, acao: { rotulo: 'Desfazer', fazer: () => salvarRegistro(data, dados.registros[data] ?? null) } })
          }}
        />
      )}
    </section>
  )
}

interface PendProps {
  p: Pendencia
  total: number
  dados: Dados
  salvarRegistro: (data: string, reg: Registro | null) => void
  editar: (data: string) => void
}

function AvisoPendencia({ p, total, dados, salvarRegistro, editar }: PendProps) {
  const aviso = useAviso()
  const [hora, setHora] = useState('')
  const quando = `${nomeDia(p.data)}, ${ddmm(p.data)}`
  const outros = total > 1 ? ` (e mais ${total - 1} ${total === 2 ? 'dia' : 'dias'} depois deste)` : ''
  const marcar = (tipo: 'folga' | 'abonado') => {
    salvarRegistro(p.data, { data: p.data, tipo, batidas: [] })
    aviso({ texto: tipo === 'folga' ? `${quando} marcado como folga` : `${quando} marcado como abonado` })
  }

  if (p.tipo === 'sem_saida') {
    const reg = dados.registros[p.data]
    return (
      <div className="faixa alerta">
        <TriangleAlert size={20} aria-hidden />
        <div>
          <p>Na <b>{quando}</b> você registrou a chegada às {p.batidas[p.batidas.length - 1]}, mas não a saída. Que horas você saiu?{outros}</p>
          <div className="faixa-acoes">
            <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora da saída" />
            <button className="principal pequeno" disabled={!hora}
              onClick={() => { salvarRegistro(p.data, { ...reg, batidas: [...reg.batidas, hora] }); setHora(''); aviso({ texto: `Saída de ${quando} salva` }) }}>
              Salvar
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="faixa alerta">
      <TriangleAlert size={20} aria-hidden />
      <div>
        <p>Na <b>{quando}</b> não tem nada registrado. O que aconteceu?{outros}</p>
        <div className="faixa-acoes">
          <button className="principal pequeno" onClick={() => editar(p.data)}>Trabalhei</button>
          <button className="sec pequeno" onClick={() => marcar('folga')}>Folguei (banco)</button>
          <button className="sec pequeno" onClick={() => marcar('abonado')}>Feriado / atestado</button>
        </div>
      </div>
    </div>
  )
}

