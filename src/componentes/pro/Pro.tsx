import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { Canciones, PantallaCanciones } from '../canciones/Canciones'
import { Entrenador, PracticarCambio } from '../entrenador/Entrenador'
import { Oferta } from './Oferta'

/** Lo que abre el botón PRO: las herramientas de quien lo tiene o, para los demás, la compra y lo que es gratis. */
export function Pro({ alCerrar }: { alCerrar: () => void }) {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState<'entrenador' | 'canciones' | null>(null)
  const cerrar = () => setAbierto(null)
  return (
    <>
      <Oferta alCerrar={alCerrar} probar={{ entrenador: () => setAbierto('entrenador'), canciones: () => setAbierto('canciones') }}>
        <Entrenador />
        <Canciones />
        <p className="px-4 text-center text-sm text-balance text-polvo">{t.pro.enCamino}</p>
      </Oferta>
      <AnimatePresence>
        {abierto === 'entrenador' && <PracticarCambio key="entrenador" par={PAR_GRATIS} alCerrar={cerrar} />}
        {abierto === 'canciones' && <PantallaCanciones key="canciones" alCerrar={cerrar} />}
      </AnimatePresence>
    </>
  )
}
