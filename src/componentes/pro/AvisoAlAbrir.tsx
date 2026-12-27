import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { useCompra } from '../../lib/compras'
import { anotarInvitacion, puedeInvitar } from '../../lib/invitacion'
import { onboardingAbierto } from '../../lib/onboarding'
import { Boton } from '../Boton'
import { Hoja } from '../practica/Hoja'

/** Pasados estos ms desde que se abrió Akogi, ya sería interrumpir. */
const MARGEN = 8000

/** Invitación a Akogi PRO al abrir la aplicación. Cada cuánto sale lo decide lib/invitacion.ts. */
export function AvisoAlAbrir({ alVer }: { alVer: () => void }) {
  const { t } = useTranslation()
  const { precio } = useCompra()
  const [abierto, setAbierto] = useState(false)
  const quieto = useRef(true)
  const cerrar = () => setAbierto(false)

  // Si ya está tocando algo cuando llega el precio, se deja para otro día.
  useEffect(() => {
    const ocupar = () => { quieto.current = false }
    window.addEventListener('pointerdown', ocupar, true)
    window.addEventListener('keydown', ocupar, true)
    return () => {
      window.removeEventListener('pointerdown', ocupar, true)
      window.removeEventListener('keydown', ocupar, true)
    }
  }, [])
  useEffect(() => {
    if (!quieto.current || performance.now() > MARGEN || onboardingAbierto() || !puedeInvitar('abrir')) return
    quieto.current = false
    anotarInvitacion()
    setAbierto(true)
  }, [precio])

  return (
    <Hoja titulo={t.pro.titulo} abierta={abierto} alCerrar={cerrar}>
      <p className="text-pretty">{t.pro.invitacion.textoAbrir}</p>
      <div className="mt-6 flex flex-col gap-2 apaisado:mt-4 apaisado:grid apaisado:grid-cols-2">
        <Boton variante="principal" className="min-h-14 !rounded-2xl apaisado:order-last apaisado:min-h-12" onClick={() => { cerrar(); alVer() }}>{t.pro.ver}</Boton>
        <Boton className="min-h-14 !rounded-2xl apaisado:min-h-12" onClick={cerrar}>{t.pro.invitacion.ahoraNo}</Boton>
      </div>
    </Hoja>
  )
}
