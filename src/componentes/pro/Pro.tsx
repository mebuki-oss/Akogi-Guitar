import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { PantallaCanciones } from '../canciones/Canciones'
import { PracticarCambio } from '../entrenador/Entrenador'
import { Oferta } from './Oferta'

/** Lo que abre el botón PRO, que solo ve quien no lo tiene: la compra y lo que es gratis. */
export function Pro({ alCerrar }: { alCerrar: () => void }) {
  const [abierto, setAbierto] = useState<'entrenador' | 'canciones' | null>(null)
  const cerrar = () => setAbierto(null)
  return (
    <>
      <Oferta alCerrar={alCerrar} probar={{ entrenador: () => setAbierto('entrenador'), canciones: () => setAbierto('canciones') }} />
      <AnimatePresence>
        {abierto === 'entrenador' && <PracticarCambio key="entrenador" par={PAR_GRATIS} alCerrar={cerrar} />}
        {abierto === 'canciones' && <PantallaCanciones key="canciones" alCerrar={cerrar} />}
      </AnimatePresence>
    </>
  )
}
