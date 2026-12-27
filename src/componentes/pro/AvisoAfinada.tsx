import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lectura } from '../../hooks/useAfinador'
import { useTranslation } from '../../i18n'
import { crearRevision } from '../../lib/cuerdasAfinadas'
import { anotarInvitacion, puedeInvitar } from '../../lib/invitacion'
import { Boton } from '../Boton'

/** Al quedar afinadas las seis cuerdas, felicita e invita a Akogi PRO. No tapa la pantalla ni detiene el afinador. */
export function AvisoAfinada({ lectura, alVer }: { lectura: Lectura | null; alVer: () => void }) {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState(false)
  const [revisar] = useState(crearRevision)
  const cerrar = () => setAbierto(false)
  useEffect(() => {
    if (!lectura || !revisar(lectura.indice, lectura.cents) || !puedeInvitar('afinado')) return
    anotarInvitacion()
    setAbierto(true)
  }, [lectura, revisar])

  return createPortal(
    <div role="status" data-sin-deslizar className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 flex justify-center px-5">
      <AnimatePresence>
        {abierto && (
          <motion.div
            className="pointer-events-auto w-full max-w-[440px] rounded-3xl border border-costura bg-felpa p-4 apaisado:flex apaisado:max-w-[640px] apaisado:items-center apaisado:gap-4 apaisado:p-3 apaisado:pl-5"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2 }}
          >
            <div className="grow">
              <p className="text-lg font-semibold text-afinado">{t.pro.invitacion.afinada}</p>
              <p className="text-sm text-pretty text-polvo">{t.pro.invitacion.textoAfinada}</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 apaisado:mt-0 apaisado:shrink-0">
              <Boton className="!px-2" onClick={cerrar}>{t.pro.invitacion.ahoraNo}</Boton>
              <Boton variante="principal" className="!px-2" onClick={() => { cerrar(); alVer() }}>{t.pro.invitacion.ver}</Boton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
