/** trabalho = dia normal; folga = folga compensada (desconta a jornada do banco); abonado = feriado/atestado (não conta) */
export type TipoDia = 'trabalho' | 'folga' | 'abonado'

export type ModoBatidas = 'entrada_saida' | 'quatro_batidas'

export interface Registro {
  /** AAAA-MM-DD */
  data: string
  tipo: TipoDia
  /** "HH:MM" em pares: entrada, saída, entrada, saída... */
  batidas: string[]
  /** Desconto de almoço do dia (só no modo entrada/saída). Vazio = usa o padrão. */
  almocoMin?: number
  obs?: string
}

export interface Config {
  /** Jornada esperada por dia útil, em minutos (7h20 = 440) */
  jornadaMin: number
  /** Dias da semana com jornada. 0 = domingo ... 6 = sábado */
  diasUteis: number[]
  modo: ModoBatidas
  /** Desconto de almoço padrão no modo entrada/saída */
  almocoMin: number
  /** O almoço só é descontado se o dia passar de tantos minutos entre entrada e saída */
  almocoAcimaDeMin: number
  /** Saldo do banco antes do início do controle (pode ser negativo) */
  saldoInicialMin: number
  /** Dias antes desta data são ignorados no banco. AAAA-MM-DD */
  inicio: string
  /** Jornada própria de um dia da semana (chave "0".."6"); sem chave = jornadaMin */
  jornadaDia: Record<string, number>
  /** Feriados nacionais contam como dia sem jornada */
  feriadosAuto: boolean
  /** Inclui Carnaval (seg e ter) e Corpus Christi, que são ponto facultativo */
  feriadosFacultativos: boolean
  tema: 'auto' | 'claro' | 'escuro'
  letraGrande: boolean
  /** false até terminar o primeiro acesso guiado */
  configurado: boolean
  /** Último backup salvo (AAAA-MM-DD) */
  ultimoBackup?: string
  /** Não lembrar do backup antes desta data */
  lembreteBackupApos?: string
}

export interface Dados {
  versao: 1
  config: Config
  registros: Record<string, Registro>
}
