import { useEffect, useRef } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { CREDITO } from '../../lib/app'
import { CANCIONES_GRATIS, useCanciones } from '../../lib/cancionero'
import { estadoCompra, useCompra } from '../../lib/compras'
import { anotarInvitacion } from '../../lib/invitacion'
import { Boton } from '../Boton'
import { useNombres } from '../entrenador/piezas'
import { PantallaCompleta } from '../PantallaCompleta'
import { Logo } from '../practica/Mascota'
import { Compra } from './Compra'

const ICONOS = {
  entrenador: 'M4 8H19M15 4L19 8L15 12M20 16H5M9 12L5 16L9 20',
  canciones: 'M9 18V6L19 4V16M9 18a2.500 2.500 0 1 1-5 0a2.500 2.500 0 1 1 5 0M19 16a2.500 2.500 0 1 1-5 0a2.500 2.500 0 1 1 5 0',
  futuro: 'M12 3Q12.800 11.200 21 12Q12.800 12.800 12 21Q11.200 12.800 3 12Q11.200 11.200 12 3Z',
}

/** Cómo abrir lo que es gratis de cada herramienta. */
export type Probar = Record<'entrenador' | 'canciones', () => void>

function Ventajas({ probar }: { probar?: Probar }) {
  const { t } = useTranslation()
  const { cambio } = useNombres()
  const cuantas = Math.min(useCanciones().length, CANCIONES_GRATIS)
  const gratis = {
    entrenador: t.pro.entrenador.probar(cambio(PAR_GRATIS)),
    canciones: t.pro.canciones.probar(cuantas, CANCIONES_GRATIS),
  }
  return (
    <div className="flex grow flex-col gap-6 apaisado:gap-3">
      <div className="flex flex-col items-center text-center apaisado:flex-row apaisado:justify-center apaisado:gap-4">
        <Logo className="h-20 w-auto apaisado:h-12" />
        <div>
          <p className="mt-3 font-partitura text-3xl leading-tight font-bold text-balance apaisado:mt-0 apaisado:text-left apaisado:text-2xl">{t.pro.lema}</p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-sm text-polvo apaisado:mt-0 apaisado:justify-start">
            {t.pro.valores.map((valor) => (
              <li key={valor} className="flex items-center gap-1.5">
                <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-laton" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.500 10.500L8.500 14.500L15.500 6" />
                </svg>
                {valor}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <ul className="flex flex-col gap-3 apaisado:grid apaisado:grid-cols-3">
        {(['entrenador', 'canciones', 'futuro'] as const).map((cual) => (
          <li key={cual} className="flex flex-col gap-3 rounded-3xl bg-felpa p-4">
            <div className="flex grow gap-3 apaisado:flex-col apaisado:gap-2">
              <svg viewBox="0 0 24 24" className="mt-0.5 size-6 shrink-0 text-laton" fill="none" stroke="currentColor" strokeWidth={1.900} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICONOS[cual]} />
              </svg>
              <div>
                <h3 className="text-lg leading-snug font-semibold">{t.pro[cual].titulo}</h3>
                <p className="mt-1 text-sm text-pretty text-polvo">{t.pro[cual].texto}</p>
                {cual === 'canciones' && <p className="mt-2 text-sm text-pretty text-polvo">{t.pro.canciones.copia}</p>}
              </div>
            </div>
            {probar && cual !== 'futuro' && <Boton className="!rounded-xl !px-3" aria-haspopup="dialog" onClick={probar[cual]}>{gratis[cual]}</Boton>}
          </li>
        ))}
      </ul>
      <div className="pb-2 text-center text-sm text-balance text-polvo">
        <p>{t.pro.apoyo}</p>
        <p className="mt-1" lang="en">{CREDITO}</p>
      </div>
    </div>
  )
}

/**
 * Pantalla de Akogi PRO: qué incluye y cuánto cuesta. Al comprar, dice dónde está y vuelve a donde se estaba.
 * Desde un candado no lleva `probar`.
 */
export function Oferta({ alCerrar, probar }: { alCerrar: () => void; probar?: Probar }) {
  const { t } = useTranslation()
  const { completo } = useCompra()
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!estadoCompra().completo) anotarInvitacion()
  }, [])

  return (
    <PantallaCompleta dialogo={dialogo} titulo={t.pro.titulo} cierra alVolver={alCerrar} pie={!completo && <Compra />}>
      {completo ? (
        <div className="flex grow flex-col gap-4">
          <div role="status" className="my-auto flex flex-col items-center gap-3 py-4 text-center text-balance">
            <Logo className="h-20 w-auto apaisado:h-12" />
            <p className="font-partitura text-2xl font-semibold">{t.pro.gracias}</p>
            <p>{t.pro.donde}</p>
            <p className="text-sm text-polvo">{t.pro.enCamino}</p>
          </div>
          <Boton variante="principal" className="min-h-14 !rounded-2xl" onClick={alCerrar}>{t.pro.seguir}</Boton>
        </div>
      ) : <Ventajas probar={probar} />}
    </PantallaCompleta>
  )
}
