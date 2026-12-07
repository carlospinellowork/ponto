import { useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { AJUDA, type ChaveAjuda } from '../lib/frases'
import Folha from './Folha'

/** Botão "?" que explica um termo em uma frase */
export default function Ajuda({ chave }: { chave: ChaveAjuda }) {
  const [aberta, setAberta] = useState(false)
  const { titulo, texto } = AJUDA[chave]
  return (
    <>
      <button
        type="button" className="ajuda" aria-label={titulo}
        onClick={(e) => { e.stopPropagation(); setAberta(true) }}
      >
        <CircleHelp size={17} />
      </button>
      {aberta && (
        <Folha titulo={titulo} fechar={() => setAberta(false)}>
          <p className="texto-ajuda">{texto}</p>
          <button className="principal" onClick={() => setAberta(false)}>Entendi</button>
        </Folha>
      )}
    </>
  )
}
