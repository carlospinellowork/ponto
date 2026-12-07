import type { Config, Dados, Registro } from './tipos'
import { dataISO } from './tempo'

const CHAVE = 'ponto:dados:v1'

export function configPadrao(): Config {
  return {
    jornadaMin: 7 * 60 + 20,
    // seg a dom, exceto sexta (5): 6 x 7h20 = 44h
    diasUteis: [0, 1, 2, 3, 4, 6],
    modo: 'entrada_saida',
    almocoMin: 60,
    almocoAcimaDeMin: 6 * 60,
    saldoInicialMin: 0,
    inicio: dataISO(new Date()),
    jornadaDia: {},
    feriadosAuto: true,
    feriadosFacultativos: false,
    tema: 'auto',
    letraGrande: false,
    configurado: false,
  }
}

export function dadosVazios(): Dados {
  return { versao: 1, config: configPadrao(), registros: {} }
}

export function carregar(): Dados {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return dadosVazios()
    return validar(JSON.parse(bruto))
  } catch {
    return dadosVazios()
  }
}

export function salvar(dados: Dados): void {
  localStorage.setItem(CHAVE, JSON.stringify(dados))
}

/** Pede ao navegador para não apagar os dados quando faltar espaço */
export async function pedirPersistencia(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Valida um backup (ou o que está salvo) e completa campos faltando */
export function validar(obj: unknown): Dados {
  if (!obj || typeof obj !== 'object') throw new Error('Arquivo inválido')
  const o = obj as Partial<Dados>
  if (o.versao !== 1 || !o.registros || typeof o.registros !== 'object') throw new Error('Arquivo não é um backup do Ponto')
  const registros: Record<string, Registro> = {}
  for (const [k, r] of Object.entries(o.registros)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !r || !Array.isArray(r.batidas)) continue
    registros[k] = { ...r, data: k, tipo: r.tipo ?? 'trabalho' }
  }
  return { versao: 1, config: { ...configPadrao(), ...o.config }, registros }
}

export function baixarArquivo(nome: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Compartilha pelo menu do celular (WhatsApp, Drive...) ou baixa, se não houver suporte */
export async function compartilharOuBaixar(nome: string, blob: Blob): Promise<void> {
  const arquivo = new File([blob], nome, { type: blob.type })
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  baixarArquivo(nome, blob)
}

export function backupJSON(dados: Dados): Blob {
  return new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' })
}
