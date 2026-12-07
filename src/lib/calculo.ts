import type { Config, Dados, Registro } from './tipos'
import { dataISO, deISO, diaDaSemana, paraMinutos } from './tempo'
import { nomeFeriado } from './feriados'

export interface ResultadoDia {
  data: string
  registro?: Registro
  /** Dia da semana com jornada (pela configuração) */
  util: boolean
  esperadoMin: number
  /** Trabalhado nos pares fechados, já sem o almoço */
  trabalhadoMin: number
  almocoDescontadoMin: number
  /** Dia fechado: entra no banco */
  completo: boolean
  /** trabalhado - esperado; null enquanto o dia não fecha */
  saldoMin: number | null
  /** Dia útil sem nenhum registro (não entra no banco) */
  semRegistro: boolean
  /** Nome do feriado, quando os feriados automáticos estão ligados */
  feriado: string | null
}

/**
 * Converte batidas em minutos crescentes. Se uma batida for menor que a anterior,
 * entende que passou da meia-noite (soma 24h).
 */
export function linhaDoTempo(batidas: string[]): number[] {
  const out: number[] = []
  let offset = 0
  for (const b of batidas) {
    const m = paraMinutos(b)
    if (m === null) continue
    let v = m + offset
    if (out.length && v < out[out.length - 1]) {
      offset += 1440
      v += 1440
    }
    out.push(v)
  }
  return out
}

function somaPares(t: number[]): { fechado: number; pares: number } {
  let fechado = 0
  let pares = 0
  for (let i = 0; i + 1 < t.length; i += 2) {
    fechado += t[i + 1] - t[i]
    pares++
  }
  return { fechado, pares }
}

/** Jornada configurada para um dia da semana (0 = domingo), ignorando feriados */
export function jornadaDaSemana(dia: number, config: Config): number {
  if (!config.diasUteis.includes(dia)) return 0
  return config.jornadaDia?.[String(dia)] ?? config.jornadaMin
}

export function feriadoDoDia(data: string, config: Config): string | null {
  return config.feriadosAuto ? nomeFeriado(data, config.feriadosFacultativos) : null
}

/** Jornada esperada na data: zero em folga fixa e feriado */
export function esperadoDoDia(data: string, config: Config): number {
  if (feriadoDoDia(data, config)) return 0
  return jornadaDaSemana(diaDaSemana(data), config)
}

/** Desconto do almoço no modo entrada/saída: só com um único par e se o dia passou do limite */
function descontoAlmoco(reg: Registro, config: Config, pares: number, brutoMin: number): number {
  if (config.modo !== 'entrada_saida' || pares !== 1) return 0
  if (brutoMin <= config.almocoAcimaDeMin) return 0
  return Math.min(reg.almocoMin ?? config.almocoMin, brutoMin)
}

export function calcularDia(data: string, registro: Registro | undefined, config: Config): ResultadoDia {
  const feriado = feriadoDoDia(data, config)
  const util = config.diasUteis.includes(diaDaSemana(data)) && !feriado
  const esperadoUtil = esperadoDoDia(data, config)

  if (!registro) {
    return {
      data, util, esperadoMin: esperadoUtil, trabalhadoMin: 0, almocoDescontadoMin: 0,
      completo: false, saldoMin: null, semRegistro: util, feriado,
    }
  }

  if (registro.tipo === 'folga') {
    return {
      data, registro, util, esperadoMin: esperadoUtil, trabalhadoMin: 0, almocoDescontadoMin: 0,
      completo: true, saldoMin: -esperadoUtil, semRegistro: false, feriado,
    }
  }

  const t = linhaDoTempo(registro.batidas)
  const { fechado, pares } = somaPares(t)
  const almoco = descontoAlmoco(registro, config, pares, fechado)
  const trabalhado = fechado - almoco
  // Feriado/atestado: não se espera jornada; se trabalhou, vai tudo para o banco
  const esperado = registro.tipo === 'abonado' ? 0 : esperadoUtil
  const completo = registro.tipo === 'abonado' ? t.length % 2 === 0 : t.length > 0 && t.length % 2 === 0

  return {
    data, registro, util, esperadoMin: esperado, trabalhadoMin: trabalhado, almocoDescontadoMin: almoco,
    completo, saldoMin: completo ? trabalhado - esperado : null, semRegistro: false, feriado,
  }
}

/** Saldo do banco considerando os dias fechados até `ate` (inclusive). */
export function saldoBanco(dados: Dados, ate?: string): number {
  let total = dados.config.saldoInicialMin
  for (const reg of Object.values(dados.registros)) {
    if (reg.data < dados.config.inicio) continue
    if (ate && reg.data > ate) continue
    const r = calcularDia(reg.data, reg, dados.config)
    if (r.saldoMin !== null) total += r.saldoMin
  }
  return total
}

export interface Andamento {
  /** Trabalhado até `agoraMin`, contando o par aberto e o almoço */
  trabalhadoAgoraMin: number
  /** Horário (minutos, pode passar de 1440) para cumprir a jornada do dia */
  saidaJornadaMin: number
  /** Horário para deixar o banco zerado, usando o saldo anterior a hoje */
  saidaZerarBancoMin: number
  /** Almoço estimado que ainda vai ser descontado (já incluído nas saídas) */
  almocoPrevistoMin: number
}

/**
 * Para o dia em andamento (batidas ímpares) ou ainda sem batida (simula entrar agora).
 * Retorna null se o dia já está fechado ou é folga.
 */
export function andamentoDoDia(
  data: string, registro: Registro | undefined, config: Config, bancoAntesMin: number, agoraMin: number,
): Andamento | null {
  if (registro?.tipo === 'folga') return null
  const batidas = registro?.batidas ?? []
  let t = linhaDoTempo(batidas)
  if (t.length % 2 === 0 && t.length > 0) return null
  if (t.length === 0) t = [agoraMin]

  const entrada = t[t.length - 1]
  const { fechado, pares } = somaPares(t.slice(0, -1))
  const esperado = registro?.tipo === 'abonado' ? 0 : esperadoDoDia(data, config)

  // Ainda não fechou nenhum par: o almoço ainda vai acontecer/ser descontado
  const almocoPadrao = registro?.almocoMin ?? config.almocoMin
  const almocoPrevisto = pares === 0 && esperado > config.almocoAcimaDeMin ? almocoPadrao : 0

  const saidaJornada = entrada + Math.max(0, esperado - fechado) + almocoPrevisto
  const agora = Math.max(agoraMin < entrada - 720 ? agoraMin + 1440 : agoraMin, entrada)
  const brutoAgora = fechado + (agora - entrada)
  const almocoAgora = pares === 0 && config.modo === 'entrada_saida' && brutoAgora > config.almocoAcimaDeMin
    ? Math.min(almocoPadrao, brutoAgora) : 0

  return {
    trabalhadoAgoraMin: brutoAgora - almocoAgora,
    saidaJornadaMin: saidaJornada,
    saidaZerarBancoMin: saidaJornada - bancoAntesMin,
    almocoPrevistoMin: almocoPrevisto,
  }
}

export interface ResumoPeriodo {
  trabalhadoMin: number
  esperadoMin: number
  saldoMin: number
  diasFechados: number
  diasSemRegistro: number
  folgas: number
}

/** `hoje`: dias a partir dele não contam como "sem registro" */
export function resumir(dias: ResultadoDia[], hoje?: string): ResumoPeriodo {
  const r: ResumoPeriodo = { trabalhadoMin: 0, esperadoMin: 0, saldoMin: 0, diasFechados: 0, diasSemRegistro: 0, folgas: 0 }
  for (const d of dias) {
    if (d.semRegistro && (!hoje || d.data < hoje)) r.diasSemRegistro++
    if (d.saldoMin === null) continue
    r.trabalhadoMin += d.trabalhadoMin
    r.esperadoMin += d.esperadoMin
    r.saldoMin += d.saldoMin
    r.diasFechados++
    if (d.registro?.tipo === 'folga') r.folgas++
  }
  return r
}

function somarDias(iso: string, n: number): string {
  const d = deISO(iso)
  d.setDate(d.getDate() + n)
  return dataISO(d)
}

export interface ResumoSemana {
  /** Segunda-feira da semana */
  inicio: string
  fim: string
  /** Fechado nos dias anteriores + o que já foi feito hoje */
  trabalhadoMin: number
  /** Jornada da semana inteira (descontando feriados e folgas usando o banco) */
  esperadoMin: number
  /** Dias com jornada que ainda vêm depois de hoje */
  diasRestantes: number
}

/** Semana de segunda a domingo que contém `hoje`. `hojeAgoraMin` = trabalhado até agora no dia em andamento. */
export function resumoSemana(dados: Dados, hoje: string, hojeAgoraMin = 0): ResumoSemana {
  const dow = diaDaSemana(hoje)
  const inicio = somarDias(hoje, -((dow + 6) % 7))
  const r: ResumoSemana = { inicio, fim: somarDias(inicio, 6), trabalhadoMin: 0, esperadoMin: 0, diasRestantes: 0 }
  for (let i = 0; i < 7; i++) {
    const data = somarDias(inicio, i)
    const reg = dados.registros[data]
    const dia = calcularDia(data, reg, dados.config)
    if (reg?.tipo !== 'folga') r.esperadoMin += dia.esperadoMin
    if (data < hoje && dia.saldoMin !== null && reg?.tipo !== 'folga') r.trabalhadoMin += dia.trabalhadoMin
    if (data === hoje) r.trabalhadoMin += dia.completo ? dia.trabalhadoMin : hojeAgoraMin
    if (data > hoje && dia.esperadoMin > 0 && reg?.tipo !== 'folga') r.diasRestantes++
  }
  return r
}

export interface PlanoFolga {
  /** Horas que a folga (e outras folgas já marcadas até ela) vão consumir */
  precisaMin: number
  /** Banco hoje (só dias até hoje) */
  bancoMin: number
  /** O que falta juntar; 0 = já dá */
  faltaMin: number
  /** Dias de trabalho até a véspera para juntar a diferença */
  diasParaJuntar: number
  /** Minutos extras por dia (arredondado para cima) */
  porDiaMin: number
  /** A data escolhida não tem jornada (folga fixa ou feriado) */
  diaSemJornada: boolean
}

/** Quanto precisa trabalhar a mais por dia, de amanhã (ou hoje, se ainda não fechou) até a véspera, para folgar em `alvo`. */
export function planejarFolga(dados: Dados, hoje: string, alvo: string): PlanoFolga {
  const { config } = dados
  const banco = saldoBanco(dados, hoje)
  let precisa = esperadoDoDia(alvo, config)
  let dias = 0
  const hojeFechado = calcularDia(hoje, dados.registros[hoje], config).saldoMin !== null
  for (let d = hojeFechado ? somarDias(hoje, 1) : hoje; d < alvo; d = somarDias(d, 1)) {
    const reg = dados.registros[d]
    if (reg?.tipo === 'folga') { if (d > hoje) precisa += esperadoDoDia(d, config); continue }
    if (esperadoDoDia(d, config) > 0) dias++
  }
  const falta = Math.max(0, precisa - banco)
  return {
    precisaMin: precisa, bancoMin: banco, faltaMin: falta, diasParaJuntar: dias,
    porDiaMin: falta > 0 && dias > 0 ? Math.ceil(falta / dias) : 0,
    diaSemJornada: esperadoDoDia(alvo, config) === 0,
  }
}

export type Pendencia =
  | { tipo: 'sem_saida'; data: string; batidas: string[] }
  | { tipo: 'sem_registro'; data: string }

/** Dias anteriores a hoje (últimos `janela` dias, a partir do início) com batida faltando ou sem registro. Mais recente primeiro. */
export function pendencias(dados: Dados, hoje: string, janela = 7): Pendencia[] {
  const out: Pendencia[] = []
  for (let i = 1; i <= janela; i++) {
    const data = somarDias(hoje, -i)
    if (data < dados.config.inicio) break
    const reg = dados.registros[data]
    const dia = calcularDia(data, reg, dados.config)
    if (reg && reg.tipo !== 'folga' && reg.batidas.length % 2 === 1) out.push({ tipo: 'sem_saida', data, batidas: reg.batidas })
    else if (dia.semRegistro) out.push({ tipo: 'sem_registro', data })
  }
  return out
}
