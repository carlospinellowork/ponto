import { describe, expect, it } from 'vitest'
import { feriadosDoAno, pascoa } from './feriados'
import { calcularDia, pendencias, planejarFolga, resumoSemana } from './calculo'
import { configPadrao } from './armazenamento'
import { duracao, fraseBanco } from './frases'
import { dataISO } from './tempo'
import type { Dados, Registro } from './tipos'

const cfg = { ...configPadrao(), inicio: '2026-11-01' }
const reg = (data: string, batidas: string[], extra: Partial<Registro> = {}): Registro => ({ data, tipo: 'trabalho', batidas, ...extra })
const dados = (registros: Record<string, Registro>, extra = {}): Dados => ({ versao: 1, config: { ...cfg, ...extra }, registros })

describe('feriados', () => {
  it('calcula a Páscoa', () => {
    expect(dataISO(pascoa(2026))).toBe('2026-04-05')
    expect(dataISO(pascoa(2027))).toBe('2027-03-28')
  })
  it('lista feriados nacionais e, se pedido, os facultativos', () => {
    const f = feriadosDoAno(2026, false)
    expect(f.get('2026-04-03')).toBe('Sexta-feira Santa')
    expect(f.get('2026-11-20')).toBe('Consciência Negra')
    expect(f.has('2026-02-16')).toBe(false)
    const comFac = feriadosDoAno(2026, true)
    expect(comFac.get('2026-02-16')).toBe('Carnaval')
    expect(comFac.get('2026-02-17')).toBe('Carnaval')
    expect(comFac.get('2026-06-04')).toBe('Corpus Christi')
  })
  it('feriado não tem jornada e trabalhar nele vai todo para o banco', () => {
    // 25/12/2026 é sexta (já folga); 2026-11-02 é segunda
    expect(calcularDia('2026-11-02', undefined, cfg)).toMatchObject({ esperadoMin: 0, semRegistro: false, feriado: 'Finados' })
    expect(calcularDia('2026-11-02', reg('2026-11-02', ['08:00', '12:00']), cfg).saldoMin).toBe(240)
  })
  it('pode desligar os feriados automáticos', () => {
    expect(calcularDia('2026-11-02', undefined, { ...cfg, feriadosAuto: false }).esperadoMin).toBe(440)
  })
})

describe('jornada por dia da semana', () => {
  it('usa a jornada própria do dia', () => {
    const c = { ...cfg, jornadaDia: { '6': 240 } }
    expect(calcularDia('2026-12-12', reg('2026-12-12', ['08:00', '12:00']), c).saldoMin).toBe(0)
    expect(calcularDia('2026-12-07', reg('2026-12-07', ['08:00', '16:20']), c).saldoMin).toBe(0)
  })
})

describe('resumoSemana', () => {
  it('soma a semana de segunda a domingo', () => {
    // semana 07/12 (seg) a 13/12 (dom); sexta 11 é folga fixa
    const d = dados({
      '2026-12-07': reg('2026-12-07', ['08:00', '17:00']), // 8h
      '2026-12-08': reg('2026-12-08', ['08:00', '16:20']), // 7h20
    })
    const r = resumoSemana(d, '2026-12-09', 60)
    expect(r.inicio).toBe('2026-12-07')
    expect(r.esperadoMin).toBe(6 * 440)
    expect(r.trabalhadoMin).toBe(480 + 440 + 60)
    expect(r.diasRestantes).toBe(3) // qui, sáb, dom
  })
  it('folga marcada sai da meta da semana', () => {
    const d = dados({ '2026-12-10': { data: '2026-12-10', tipo: 'folga', batidas: [] } })
    expect(resumoSemana(d, '2026-12-07').esperadoMin).toBe(5 * 440)
  })
})

describe('planejarFolga', () => {
  it('divide o que falta pelos dias até a véspera', () => {
    // hoje seg 07/12 sem batida; folga na qui 10/12 -> junta seg, ter, qua
    const p = planejarFolga(dados({}), '2026-12-07', '2026-12-10')
    expect(p.precisaMin).toBe(440)
    expect(p.diasParaJuntar).toBe(3)
    expect(p.porDiaMin).toBe(147)
  })
  it('com banco suficiente não falta nada', () => {
    const p = planejarFolga(dados({}, { saldoInicialMin: 500 }), '2026-12-07', '2026-12-10')
    expect(p.faltaMin).toBe(0)
    expect(p.porDiaMin).toBe(0)
  })
  it('dia de folga fixa não precisa de horas', () => {
    expect(planejarFolga(dados({}), '2026-12-07', '2026-12-11').diaSemJornada).toBe(true)
  })
})

describe('pendencias', () => {
  it('acha saída esquecida e dia útil sem registro', () => {
    const d = dados({ '2026-12-06': reg('2026-12-06', ['08:00']) })
    const p = pendencias(d, '2026-12-08', 3)
    expect(p).toEqual([
      { tipo: 'sem_registro', data: '2026-12-07' },
      { tipo: 'sem_saida', data: '2026-12-06', batidas: ['08:00'] },
      { tipo: 'sem_registro', data: '2026-12-05' },
    ])
  })
  it('não volta antes do início do controle', () => {
    expect(pendencias(dados({}, { inicio: '2026-12-08' }), '2026-12-08')).toEqual([])
  })
})

describe('frases', () => {
  it('escreve durações e o banco em linguagem simples', () => {
    expect(duracao(80)).toBe('1h20')
    expect(duracao(45)).toBe('45min')
    expect(duracao(120)).toBe('2h')
    expect(fraseBanco(-510)).toBe('Você está devendo 8h30')
    expect(fraseBanco(80)).toBe('Você tem 1h20 sobrando')
  })
})
