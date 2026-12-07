import * as XLSX from 'xlsx'
import type { Dados } from './tipos'
import { calcularDia, resumir, saldoBanco, type ResultadoDia } from './calculo'
import { dataBR, dataISO, deISO, formatarMin, nomeDia, paraMinutos } from './tempo'

const ROTULO_TIPO = { trabalho: 'Trabalho', folga: 'Folga (banco)', abonado: 'Feriado/abonado' } as const

function situacao(r: ResultadoDia): string {
  if (r.registro) {
    if (r.registro.tipo === 'trabalho' && !r.completo) return 'Incompleto'
    if (r.feriado && r.registro.tipo === 'trabalho') return `Trabalho no feriado (${r.feriado})`
    return ROTULO_TIPO[r.registro.tipo]
  }
  if (r.feriado) return `Feriado: ${r.feriado}`
  return r.util ? 'Sem registro' : 'Folga fixa'
}

/** Célula de horário/duração no formato do Excel (fração do dia) */
function tempo(min: number, formato = '[h]:mm'): XLSX.CellObject {
  return { t: 'n', v: min / 1440, z: formato }
}

function datasEntre(de: string, ate: string): string[] {
  const out: string[] = []
  for (let d = deISO(de); dataISO(d) <= ate; d.setDate(d.getDate() + 1)) out.push(dataISO(d))
  return out
}

function diaAnterior(iso: string): string {
  const d = deISO(iso)
  d.setDate(d.getDate() - 1)
  return dataISO(d)
}

export function gerarExcel(dados: Dados, de: string, ate: string): Blob {
  const { config } = dados
  const datas = datasEntre(de, ate)
  const dias = datas.map((d) => calcularDia(d, dados.registros[d], config))
  const maxPares = Math.max(1, ...dias.map((d) => Math.ceil((d.registro?.batidas.length ?? 0) / 2)))

  const cab: string[] = ['Data', 'Dia', 'Situação']
  for (let i = 1; i <= maxPares; i++) cab.push(`Entrada ${i}`, `Saída ${i}`)
  cab.push('Almoço descontado', 'Trabalhado', 'Esperado', 'Saldo do dia', 'Banco acumulado', 'Observação')

  let banco = saldoBanco(dados, diaAnterior(de))
  const linhas: (XLSX.CellObject | string | null)[][] = [cab]
  for (const r of dias) {
    const linha: (XLSX.CellObject | string | null)[] = [dataBR(r.data), nomeDia(r.data), situacao(r)]
    const batidas = r.registro?.tipo === 'folga' ? [] : (r.registro?.batidas ?? [])
    for (let i = 0; i < maxPares * 2; i++) {
      const m = batidas[i] ? paraMinutos(batidas[i]) : null
      linha.push(m === null ? null : tempo(m, 'hh:mm'))
    }
    const temValor = r.saldoMin !== null
    if (temValor && r.data >= config.inicio) banco += r.saldoMin!
    linha.push(
      r.almocoDescontadoMin ? tempo(r.almocoDescontadoMin) : null,
      temValor ? tempo(r.trabalhadoMin) : null,
      temValor ? tempo(r.esperadoMin) : null,
      temValor ? formatarMin(r.saldoMin!, true) : null,
      formatarMin(banco, true),
      r.registro?.obs ?? null,
    )
    linhas.push(linha)
  }

  const res = resumir(dias.filter((d) => d.data >= config.inicio), dataISO(new Date()))
  const resumo: (XLSX.CellObject | string | number)[][] = [
    ['Período', `${dataBR(de)} a ${dataBR(ate)}`],
    ['Jornada padrão por dia', formatarMin(config.jornadaMin)],
    ['Dias fechados', res.diasFechados],
    ['Folgas usando o banco', res.folgas],
    ['Dias úteis sem registro', res.diasSemRegistro],
    ['Total trabalhado', tempo(res.trabalhadoMin)],
    ['Total esperado', tempo(res.esperadoMin)],
    ['Saldo do período', formatarMin(res.saldoMin, true)],
    ['Banco no fim do período', formatarMin(banco, true)],
    ['Gerado em', new Date().toLocaleString('pt-BR')],
  ]

  const wb = XLSX.utils.book_new()
  const wsDias = XLSX.utils.aoa_to_sheet(linhas)
  wsDias['!cols'] = cab.map((c) => ({ wch: Math.max(10, c.length + 2) }))
  wsDias['!cols'][cab.length - 1] = { wch: 30 }
  XLSX.utils.book_append_sheet(wb, wsDias, 'Dias')
  const wsResumo = XLSX.utils.aoa_to_sheet(resumo)
  wsResumo['!cols'] = [{ wch: 26 }, { wch: 26 }]
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo')

  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
