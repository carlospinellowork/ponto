import { dataISO } from './tempo'

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher) */
export function pascoa(ano: number): Date {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(ano, mes - 1, dia)
}

function somarDias(d: Date, n: number): string {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return dataISO(x)
}

const cache = new Map<string, Map<string, string>>()

/** Feriados do ano: data ISO -> nome */
export function feriadosDoAno(ano: number, facultativos: boolean): Map<string, string> {
  const chave = `${ano}:${facultativos}`
  const pronto = cache.get(chave)
  if (pronto) return pronto

  const f = new Map<string, string>([
    [`${ano}-01-01`, 'Confraternização Universal'],
    [`${ano}-04-21`, 'Tiradentes'],
    [`${ano}-05-01`, 'Dia do Trabalho'],
    [`${ano}-09-07`, 'Independência'],
    [`${ano}-10-12`, 'Nossa Senhora Aparecida'],
    [`${ano}-11-02`, 'Finados'],
    [`${ano}-11-15`, 'Proclamação da República'],
    [`${ano}-12-25`, 'Natal'],
  ])
  if (ano >= 2024) f.set(`${ano}-11-20`, 'Consciência Negra')
  const p = pascoa(ano)
  f.set(somarDias(p, -2), 'Sexta-feira Santa')
  if (facultativos) {
    f.set(somarDias(p, -48), 'Carnaval')
    f.set(somarDias(p, -47), 'Carnaval')
    f.set(somarDias(p, 60), 'Corpus Christi')
  }
  cache.set(chave, f)
  return f
}

export function nomeFeriado(data: string, facultativos: boolean): string | null {
  return feriadosDoAno(Number(data.slice(0, 4)), facultativos).get(data) ?? null
}
