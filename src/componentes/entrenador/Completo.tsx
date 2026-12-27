import { useEffect, useState } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { CANCIONES_GRATIS } from '../../lib/cancionero'
import { comprar, estadoCompra, revisarCompra, useCompra } from '../../lib/compras'
import { Boton } from '../Boton'
import { Candado, Enlace, useNombres } from './piezas'

/** Qué añade la compra y cuánto cuesta. Solo sale al tocar algo bloqueado: Akogi no la ofrece por su cuenta. */
export function Completo({ alSeguir }: { alSeguir: () => void }) {
  const { t } = useTranslation()
  const { cambio } = useNombres()
  const { completo, precio, pendiente } = useCompra()
  const [ocupado, setOcupado] = useState(!precio)
  const [aviso, setAviso] = useState<'fallo' | 'noEsta' | null>(null)
  useEffect(() => {
    if (!estadoCompra().precio) void revisarCompra().then(() => setOcupado(false))
  }, [])

  const hacer = async (accion: () => Promise<void>, siNo: typeof aviso) => {
    setAviso(null)
    setOcupado(true)
    try {
      await accion()
      if (!estadoCompra().completo) setAviso(siNo)
    } catch {
      setAviso('fallo')
    }
    setOcupado(false)
  }
  const textos = t.entrenador.completo

  if (completo)
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="text-center text-lg text-balance">{textos.gracias}</p>
        <Boton variante="principal" className="min-h-14 !rounded-2xl" onClick={alSeguir}>{textos.seguir}</Boton>
      </div>
    )
  return (
    <div>
      {!pendiente && <p className="flex items-center gap-3 font-semibold"><Candado className="size-5 text-laton" />{textos.bloqueado}</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {textos.ventajas.map((ventaja) => (
          <li key={ventaja} className="flex gap-3">
            <svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-laton" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.500 10.500L8.500 14.500L15.500 6" />
            </svg>
            {ventaja}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-polvo">{textos.gratis(cambio(PAR_GRATIS), CANCIONES_GRATIS)}</p>

      <div className="mt-5 flex flex-col gap-2">
        {pendiente ? (
          <p role="status" className="rounded-xl border border-costura px-4 py-3">{textos.pendiente}</p>
        ) : precio ? (
          <>
            <Boton variante="principal" className="min-h-14 !rounded-2xl" disabled={ocupado} onClick={() => void hacer(comprar, null)}>
              {ocupado ? textos.pagando : textos.comprar(precio)}
            </Boton>
            <p className="text-center text-sm text-polvo">{textos.pagoUnico}</p>
          </>
        ) : (
          <>
            <p role="status" className="text-polvo">{ocupado ? textos.consultando : textos.sinTienda}</p>
            <Boton className="!rounded-2xl" disabled={ocupado} onClick={() => void hacer(revisarCompra, null)}>{textos.reintentar}</Boton>
          </>
        )}
        <p role="alert" className="text-center text-sm text-alto empty:hidden">{aviso === 'fallo' ? textos.fallo : aviso === 'noEsta' ? textos.noEsta : null}</p>
        {precio && !pendiente && <Enlace disabled={ocupado} onClick={() => void hacer(revisarCompra, 'noEsta')}>{textos.restaurar}</Enlace>}
      </div>
    </div>
  )
}
