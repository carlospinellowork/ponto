import { useState } from 'react'
import { CalendarCheck } from 'lucide-react'
import type { Dados } from '../lib/tipos'
import { planejarFolga } from '../lib/calculo'
import { dataISO, deISO, nomeDia } from '../lib/tempo'
import { duracao } from '../lib/frases'
import Folha from '../componentes/Folha'

interface Props {
  dados: Dados
  hoje: string
  fechar: () => void
  marcar: (data: string) => void
}

export default function PlanejarFolga({ dados, hoje, fechar, marcar }: Props) {
  const amanha = deISO(hoje)
  amanha.setDate(amanha.getDate() + 1)
  const [alvo, setAlvo] = useState('')
  const plano = alvo && alvo > hoje ? planejarFolga(dados, hoje, alvo) : null
  const jaMarcada = alvo ? dados.registros[alvo]?.tipo === 'folga' : false

  return (
    <Folha titulo="Planejar uma folga" fechar={fechar}>
      <p className="nota">Escolha o dia em que quer folgar. O app calcula quanto você precisa fazer a mais até lá.</p>
      <label className="campo">
        <span>Quero folgar no dia</span>
        <input type="date" min={dataISO(amanha)} value={alvo} onChange={(e) => setAlvo(e.target.value)} />
      </label>

      {plano && (
        <div className="cartao plano">
          {plano.diaSemJornada ? (
            <p><b>{nomeDia(alvo)}</b> já é dia sem trabalho (folga ou feriado). Não precisa juntar horas.</p>
          ) : plano.faltaMin === 0 ? (
            <p>
              Você já tem horas suficientes! A folga usa <b>{duracao(plano.precisaMin)}</b> e
              seu banco tem <b>{duracao(plano.bancoMin)}</b>.
            </p>
          ) : plano.diasParaJuntar === 0 ? (
            <p>
              Não há dias de trabalho até lá. Se folgar, seu banco fica devendo <b>{duracao(plano.faltaMin)}</b>.
            </p>
          ) : (
            <p>
              Faltam <b>{duracao(plano.faltaMin)}</b>. Trabalhe <b className="pos">{duracao(plano.porDiaMin)} a mais por dia</b> nos
              próximos {plano.diasParaJuntar} {plano.diasParaJuntar === 1 ? 'dia' : 'dias'} de trabalho.
            </p>
          )}
          {!plano.diaSemJornada && plano.porDiaMin > 120 && (
            <p className="nota">Isso passa de 2h extras por dia. Talvez valha escolher um dia mais pra frente.</p>
          )}
        </div>
      )}

      {plano && !plano.diaSemJornada && (
        <button className="principal" disabled={jaMarcada} onClick={() => marcar(alvo)}>
          <CalendarCheck size={18} aria-hidden />
          {jaMarcada ? 'Folga já marcada nesse dia' : 'Marcar folga nesse dia'}
        </button>
      )}
    </Folha>
  )
}
