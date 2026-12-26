import { useState } from 'react'
import { RAICES, TIPOS, type Tipo } from '../../datos/acordes'
import { acordeDe, companeroDe, PAR_GRATIS, parDe } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { Boton } from '../Boton'
import { Selector } from '../Selector'
import { Acorde, Candado, useNombres } from './piezas'

/** Para practicar un cambio que no está en el plan: dos acordes cualesquiera de los 36. */
export function Elegir({ con = 'C', completo, alPracticar, alBloqueo }: {
  /** El acorde del que se parte. */
  con?: string
  completo: boolean
  alPracticar: (par: string) => void
  alBloqueo: () => void
}) {
  const { t } = useTranslation()
  const { corto, cambio } = useNombres()
  const [cifras, setCifras] = useState<[string, string]>(() => [con, companeroDe(con)])
  const [cual, setCual] = useState<0 | 1>(1) // el primero ya viene elegido
  const { raiz, tipo } = acordeDe(cifras[cual])
  const iguales = cifras[0] === cifras[1]
  const par = parDe(...cifras)
  const cerrado = !completo && par !== PAR_GRATIS

  const poner = (nuevaRaiz: number, nuevoTipo: Tipo) => {
    const cifra = RAICES[nuevaRaiz] + TIPOS.find(({ valor }) => valor === nuevoTipo)!.sufijo
    setCifras(([a, b]) => (cual ? [a, cifra] : [cifra, b]))
  }

  return (
    <div className="flex grow flex-col gap-5 apaisado:grid apaisado:grid-cols-[1.1fr_1fr] apaisado:items-center apaisado:gap-x-6">
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as const).map((i) => (
          <Acorde
            key={i}
            cifra={cifras[i]}
            marcado={i === cual}
            etiqueta={i ? t.entrenador.segundo : t.entrenador.primero}
            alTocar={() => setCual(i)}
          />
        ))}
      </div>
      <div className="flex grow flex-col gap-4 apaisado:gap-2">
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
        <div className="mt-auto pt-2">
          {iguales ? (
            <p role="status" className="flex min-h-14 items-center justify-center text-center text-polvo">{t.entrenador.iguales}</p>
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
