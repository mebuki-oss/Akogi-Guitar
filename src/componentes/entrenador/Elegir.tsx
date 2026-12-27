import { useState } from 'react'
import { RAICES, TIPOS, type Tipo } from '../../datos/acordes'
import { acordeDe, ajustarA, cambioDe, cifrasDe, companeroDe, CUANTOS, PAR_GRATIS, PROGRESIONES, seRepite } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { Boton } from '../Boton'
import { Selector } from '../Selector'
import { Cadena, Candado, useNombres } from './piezas'

/** Para practicar algo que no está en el plan: dos, tres o cuatro acordes cualesquiera de los 36. */
export function Elegir({ con = 'C', completo, alPracticar, alBloqueo }: {
  /** El acorde del que se parte. */
  con?: string
  completo: boolean
  alPracticar: (par: string) => void
  alBloqueo: () => void
}) {
  const { t } = useTranslation()
  const { corto, cambio, hablado } = useNombres()
  const [cifras, setCifras] = useState(() => [con, companeroDe(con)])
  const [cual, setCual] = useState(1) // el primero ya viene elegido
  const { raiz, tipo } = acordeDe(cifras[cual])
  const par = cambioDe(cifras)
  const cerrado = !completo && par !== PAR_GRATIS

  const poner = (nuevaRaiz: number, nuevoTipo: Tipo) => {
    const cifra = RAICES[nuevaRaiz] + TIPOS.find(({ valor }) => valor === nuevoTipo)!.sufijo
    setCifras((lista) => lista.map((c, i) => (i === cual ? cifra : c)))
  }
  const dejar = (cuantos: number) => {
    setCifras(ajustarA(cifras, cuantos))
    setCual(cuantos > cifras.length ? cifras.length : Math.min(cual, cuantos - 1)) // si hay nuevos, el primero de ellos
  }

  return (
    <div className="flex grow flex-col gap-4 apaisado:grid apaisado:grid-cols-[1.1fr_1fr] apaisado:items-center apaisado:gap-x-6">
      <Cadena
        cifras={cifras}
        paso={cual}
        marcado
        etiqueta={(n) => t.entrenador.acorde(n + 1)}
        alTocar={setCual}
      />
      <div className="flex grow flex-col gap-3 apaisado:gap-2">
        <Selector
          etiqueta={t.entrenador.cantidad}
          opciones={CUANTOS.map((n) => ({ clave: String(n), valor: n, contenido: t.entrenador.cuantos(n) }))}
          valor={cifras.length}
          alCambiar={dejar}
          className="grid-cols-3 [&>button]:min-h-11"
        />
        <div role="group" aria-label={t.entrenador.progresiones} className="grid grid-cols-2 gap-2">
          {PROGRESIONES.map((progresion) => (
            <button
              key={progresion}
              type="button"
              aria-label={hablado(progresion)}
              aria-pressed={progresion === par}
              onClick={() => { setCifras(cifrasDe(progresion)); setCual(0) }}
              className={`min-h-11 rounded-full border px-2 text-sm font-medium transition-colors ${progresion === par ? 'border-laton text-laton' : 'border-costura text-polvo hover:text-hueso'}`}
            >
              {cambio(progresion)}
            </button>
          ))}
        </div>
        <Selector
          etiqueta={t.acordes.nota}
          opciones={RAICES.map((nota, valor) => ({ clave: nota, valor, contenido: <span className="font-partitura text-lg font-bold">{corto(nota)}</span> }))}
          valor={raiz}
          alCambiar={(r) => poner(r, tipo)}
          className="grid-cols-6 gap-1 [&>button]:px-0 apaisado:[&>button]:min-h-11"
        />
        <Selector
          etiqueta={t.acordes.tipo}
          opciones={TIPOS.map(({ valor }) => ({ clave: valor, valor, contenido: t.acordes.tipos[valor] }))}
          valor={tipo}
          alCambiar={(nuevo) => poner(raiz, nuevo)}
          className="grid-cols-3"
        />
        {/* Siempre al alcance del pulgar, aunque no quepa todo. */}
        <div className="sticky bottom-0 mt-auto -mb-[max(1.25rem,env(safe-area-inset-bottom))] bg-estuche pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] apaisado:-mb-3 apaisado:pt-2 apaisado:pb-3">
          {seRepite(cifras) ? (
            <p role="status" className="flex min-h-14 items-center justify-center text-center text-balance text-polvo">{cifras.length > 2 ? t.entrenador.seguidos : t.entrenador.iguales}</p>
          ) : (
            <Boton
              variante="principal"
              className="flex min-h-14 w-full items-center justify-center gap-2.5 !rounded-2xl"
              aria-haspopup={cerrado ? 'dialog' : undefined}
              onClick={() => (cerrado ? alBloqueo() : alPracticar(par))}
            >
              {cerrado && <><Candado /><span className="sr-only">{t.entrenador.bloqueado}.</span></>}
              {t.entrenador.practicar(cambio(par))}
            </Boton>
          )}
        </div>
      </div>
    </div>
  )
}
