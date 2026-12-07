/** 80 -> "1h20"; 45 -> "45min"; 120 -> "2h"; 0 -> "0min" */
export function duracao(min: number): string {
  const abs = Math.abs(Math.round(min))
  const h = Math.floor(abs / 60)
  const m = abs % 60
  if (!h) return `${m}min`
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export function fraseBanco(min: number): string {
  if (min === 0) return 'Seu banco está zerado'
  return min > 0 ? `Você tem ${duracao(min)} sobrando` : `Você está devendo ${duracao(min)}`
}

/** `hoje` = true para falar do dia atual ("a mais hoje") */
export function fraseSaldoDia(min: number, hoje = true): string {
  if (min === 0) return 'Jornada cumprida certinho'
  const quando = hoje ? ' hoje' : ''
  return min > 0 ? `${duracao(min)} a mais${quando}` : `Faltou ${duracao(min)}${quando}`
}

/** Glossário usado nos botões "?" */
export const AJUDA = {
  banco: {
    titulo: 'O que é o banco de horas?',
    texto: 'É a soma do que você trabalhou a mais ou a menos. Saiu mais tarde? O tempo extra entra no banco. Saiu mais cedo? Sai do banco. Assim um dia compensa o outro.',
  },
  jornada: {
    titulo: 'O que é a jornada?',
    texto: 'É quanto você precisa trabalhar em cada dia, sem contar o almoço. Ex.: 7h20 por dia.',
  },
  folga: {
    titulo: 'Folga usando o banco',
    texto: 'Use quando você não foi trabalhar num dia normal e quer pagar com as horas que juntou. O app desconta a jornada daquele dia do seu banco.',
  },
  abonado: {
    titulo: 'Feriado ou abonado',
    texto: 'Use para feriado, atestado médico ou qualquer dia em que você não precisava trabalhar. Não desconta nada do banco. Se trabalhou mesmo assim, tudo vira hora a mais.',
  },
  almoco: {
    titulo: 'Desconto do almoço',
    texto: 'Se você só registra a chegada e a saída, o app tira o tempo do almoço automaticamente. Em dias curtos (até 6h) ele não desconta.',
  },
  previsao: {
    titulo: 'Como o app calcula a saída?',
    texto: 'Ele soma a jornada do dia (e o almoço) ao horário em que você chegou. Se tiver horas sobrando no banco, mostra também quando você pode sair usando elas.',
  },
  semana: {
    titulo: 'Resumo da semana',
    texto: 'Mostra quanto você já trabalhou de segunda a domingo e quanto a semana pede no total. Feriados e folgas não entram na conta.',
  },
} as const

export type ChaveAjuda = keyof typeof AJUDA
