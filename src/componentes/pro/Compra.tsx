import { useEffect, useState } from 'react'
import { useTranslation } from '../../i18n'
import { comprar, estadoCompra, revisarCompra, useCompra } from '../../lib/compras'
import { anotarFallo } from '../../lib/diagnostics'
import { Boton } from '../Boton'
import { Enlace } from '../entrenador/piezas'

/** El precio y el botón de pago, siempre a la vista bajo lo que incluye. */
export function Compra() {
  const { t } = useTranslation()
  const { precio, pendiente } = useCompra()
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
    } catch (e) {
      anotarFallo(e, 'purchase')
      setAviso('fallo')
    }
    setOcupado(false)
  }

  return (
    <footer className="sticky bottom-0 border-t border-costura bg-estuche">
      <div className="mx-auto flex max-w-[480px] flex-col gap-1 px-5 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] apaisado:max-w-[640px] apaisado:flex-row apaisado:flex-wrap apaisado:items-center apaisado:gap-x-4 apaisado:pt-2 apaisado:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {pendiente ? (
          <p role="status" className="py-3 text-center text-balance apaisado:grow">{t.pro.pendiente}</p>
        ) : precio ? (
          <>
            <Boton variante="principal" className="min-h-14 !rounded-2xl apaisado:min-h-12 apaisado:grow" disabled={ocupado} onClick={() => void hacer(comprar, null)}>
              {ocupado ? t.pro.pagando : t.pro.comprar(precio)}
            </Boton>
            <p className="pt-1 text-center text-sm font-medium apaisado:pt-0">{t.pro.pagoUnico}</p>
          </>
        ) : (
          <>
            <p role="status" className="mb-1 text-center text-sm text-balance text-polvo apaisado:flex-1">{ocupado ? t.pro.consultando : t.pro.sinTienda}</p>
            <Boton className="!rounded-2xl" disabled={ocupado} onClick={() => void hacer(revisarCompra, null)}>{t.pro.reintentar}</Boton>
          </>
        )}
        <p role="alert" className="pt-1 text-center text-sm text-alto empty:hidden apaisado:order-last apaisado:w-full">{aviso && t.pro[aviso]}</p>
        {precio && !pendiente && <Enlace disabled={ocupado} onClick={() => void hacer(revisarCompra, 'noEsta')}>{t.pro.restaurar}</Enlace>}
      </div>
    </footer>
  )
}
