import { describe, expect, it } from 'vitest'
import { andamentoDoDia, calcularDia, saldoBanco } from './calculo'
import { configPadrao } from './armazenamento'
import type { Dados, Registro } from './tipos'

// 2026-12-07 é segunda; 2026-12-11 é sexta
const SEG = '2026-12-07'
const SEX = '2026-12-11'
const cfg = { ...configPadrao(), inicio: '2026-12-01' }
const reg = (data: string, batidas: string[], extra: Partial<Registro> = {}): Registro =>
  ({ data, tipo: 'trabalho', batidas, ...extra })

describe('calcularDia', () => {
  it('dia exato de 7h20 com 1h de almoço zera o saldo', () => {
    const r = calcularDia(SEG, reg(SEG, ['08:00', '16:20']), cfg)
    expect(r.trabalhadoMin).toBe(440)
    expect(r.almocoDescontadoMin).toBe(60)
    expect(r.saldoMin).toBe(0)
  })

  it('sair mais tarde gera saldo positivo', () => {
    expect(calcularDia(SEG, reg(SEG, ['08:00', '17:00']), cfg).saldoMin).toBe(40)
  })

  it('dia curto (até 6h) não desconta almoço', () => {
    const r = calcularDia(SEG, reg(SEG, ['08:00', '13:00']), cfg)
    expect(r.almocoDescontadoMin).toBe(0)
    expect(r.saldoMin).toBe(300 - 440)
  })

  it('almoço do dia pode ser diferente do padrão', () => {
    expect(calcularDia(SEG, reg(SEG, ['08:00', '15:50'], { almocoMin: 30 }), cfg).saldoMin).toBe(0)
  })

  it('com 4 batidas usa o almoço real e não o fixo', () => {
    const r = calcularDia(SEG, reg(SEG, ['08:00', '12:00', '12:45', '16:05']), cfg)
    expect(r.almocoDescontadoMin).toBe(0)
    expect(r.trabalhadoMin).toBe(440)
  })

  it('sexta é folga fixa: trabalhar nela vai tudo para o banco', () => {
    const r = calcularDia(SEX, reg(SEX, ['08:00', '12:00']), cfg)
    expect(r.util).toBe(false)
    expect(r.saldoMin).toBe(240)
  })

  it('sexta sem registro não conta como falta', () => {
    expect(calcularDia(SEX, undefined, cfg).semRegistro).toBe(false)
    expect(calcularDia(SEG, undefined, cfg).semRegistro).toBe(true)
  })

  it('folga compensada desconta a jornada', () => {
    expect(calcularDia(SEG, { data: SEG, tipo: 'folga', batidas: [] }, cfg).saldoMin).toBe(-440)
  })

  it('feriado/abonado não desconta nada', () => {
    expect(calcularDia(SEG, { data: SEG, tipo: 'abonado', batidas: [] }, cfg).saldoMin).toBe(0)
  })

  it('dia com batida aberta não fecha', () => {
    const r = calcularDia(SEG, reg(SEG, ['08:00']), cfg)
    expect(r.completo).toBe(false)
    expect(r.saldoMin).toBeNull()
  })

  it('virada da meia-noite', () => {
    expect(calcularDia(SEG, reg(SEG, ['22:00', '06:20'], { almocoMin: 60 }), cfg).trabalhadoMin).toBe(440)
  })
})

describe('saldoBanco', () => {
  it('soma os dias e o saldo inicial, ignorando antes do início', () => {
    const dados: Dados = {
      versao: 1,
      config: { ...cfg, saldoInicialMin: 30 },
      registros: {
        '2026-11-30': reg('2026-11-30', ['08:00', '20:00']),
        '2026-12-07': reg('2026-12-07', ['08:00', '17:00']), // +40
        '2026-12-08': reg('2026-12-08', ['08:00', '16:00']), // -20
        '2026-12-09': reg('2026-12-09', ['08:00']), // aberto
      },
    }
    expect(saldoBanco(dados)).toBe(30 + 40 - 20)
    expect(saldoBanco(dados, '2026-12-07')).toBe(70)
  })
})

describe('andamentoDoDia', () => {
  it('prevê a saída da jornada e a saída que zera o banco', () => {
    const a = andamentoDoDia(SEG, reg(SEG, ['08:00']), cfg, 40, 10 * 60)!
    expect(a.saidaJornadaMin).toBe(16 * 60 + 20)
    expect(a.saidaZerarBancoMin).toBe(15 * 60 + 40)
    expect(a.trabalhadoAgoraMin).toBe(120)
  })

  it('banco negativo empurra a saída', () => {
    const a = andamentoDoDia(SEG, reg(SEG, ['08:00']), cfg, -30, 9 * 60)!
    expect(a.saidaZerarBancoMin).toBe(16 * 60 + 50)
  })

  it('depois do almoço (3 batidas) usa o almoço real', () => {
    const a = andamentoDoDia(SEG, reg(SEG, ['08:00', '12:00', '12:30']), { ...cfg, modo: 'quatro_batidas' }, 0, 13 * 60)!
    expect(a.saidaJornadaMin).toBe(12 * 60 + 30 + 200)
    expect(a.trabalhadoAgoraMin).toBe(270)
  })

  it('sem batida simula entrar agora', () => {
    const a = andamentoDoDia(SEG, undefined, cfg, 0, 7 * 60)!
    expect(a.saidaJornadaMin).toBe(7 * 60 + 440 + 60)
  })

  it('dia fechado não tem andamento', () => {
    expect(andamentoDoDia(SEG, reg(SEG, ['08:00', '17:00']), cfg, 0, 18 * 60)).toBeNull()
  })
})
