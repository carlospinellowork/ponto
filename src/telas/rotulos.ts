import type { ModoBatidas } from '../lib/tipos'

const QUATRO = ['Entrada', 'Saída almoço', 'Volta almoço', 'Saída']

/** Nome da batida de índice i (0 = primeira) */
export function rotuloBatida(modo: ModoBatidas, i: number): string {
  if (modo === 'quatro_batidas' && i < 4) return QUATRO[i]
  const extra = modo === 'quatro_batidas' ? i >= 4 : i >= 2
  return `${i % 2 === 0 ? 'Entrada' : 'Saída'}${extra ? ' extra' : ''}`
}
