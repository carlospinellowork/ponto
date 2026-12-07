import type { Config, Dados, Registro } from './tipos'
import { diaDaSemana, paraMinutos } from './tempo'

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

function esperadoDoDia(data: string, config: Config): number {
  return config.diasUteis.includes(diaDaSemana(data)) ? config.jornadaMin : 0
}

/** Desconto do almoço no modo entrada/saída: só com um único par e se o dia passou do limite */
function descontoAlmoco(reg: Registro, config: Config, pares: number, brutoMin: number): number {
  if (config.modo !== 'entrada_saida' || pares !== 1) return 0
  if (brutoMin <= config.almocoAcimaDeMin) return 0
  return Math.min(reg.almocoMin ?? config.almocoMin, brutoMin)
}

export function calcularDia(data: string, registro: Registro | undefined, config: Config): ResultadoDia {
  const util = config.diasUteis.includes(diaDaSemana(data))
  const esperadoUtil = esperadoDoDia(data, config)

  if (!registro) {
    return {
      data, util, esperadoMin: esperadoUtil, trabalhadoMin: 0, almocoDescontadoMin: 0,
      completo: false, saldoMin: null, semRegistro: util,
    }
  }

  if (registro.tipo === 'folga') {
    return {
      data, registro, util, esperadoMin: esperadoUtil, trabalhadoMin: 0, almocoDescontadoMin: 0,
      completo: true, saldoMin: -esperadoUtil, semRegistro: false,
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
    completo, saldoMin: completo ? trabalhado - esperado : null, semRegistro: false,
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
