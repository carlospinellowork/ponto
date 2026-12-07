const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "07:20" -> 440. Retorna null se inválido. */
export function paraMinutos(hhmm: string): number | null {
  const m = /^(\d{1,3}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const min = Number(m[2])
  if (min > 59) return null
  return Number(m[1]) * 60 + min
}

/** 440 -> "07:20"; -40 -> "-00:40". Com sinal=true, positivos ganham "+". */
export function formatarMin(total: number, sinal = false): string {
  const neg = total < 0
  const abs = Math.abs(Math.round(total))
  const s = `${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
  if (neg) return `-${s}`
  return sinal && abs > 0 ? `+${s}` : s
}

/** Minutos do dia -> "HH:MM", dando a volta em 24h */
export function horaDoDia(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return formatarMin(m)
}

export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function deISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

export function diaDaSemana(iso: string): number {
  return deISO(iso).getDay()
}

export function nomeDia(iso: string, curto = false): string {
  return (curto ? DIAS_CURTOS : DIAS)[diaDaSemana(iso)]
}

export const nomesDias = DIAS
export const nomesDiasCurtos = DIAS_CURTOS

export function nomeMes(mes: number): string {
  return MESES[mes]
}

export function dataBR(iso: string): string {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

export function agoraHHMM(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Todas as datas ISO do mês (mes 0-11) */
export function diasDoMes(ano: number, mes: number): string[] {
  const out: string[] = []
  const total = new Date(ano, mes + 1, 0).getDate()
  for (let d = 1; d <= total; d++) out.push(dataISO(new Date(ano, mes, d)))
  return out
}
