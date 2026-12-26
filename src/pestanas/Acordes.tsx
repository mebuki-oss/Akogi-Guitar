import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { cargarSonido } from '../audio/carga'
import { Boton } from '../componentes/Boton'
import { Diapason } from '../componentes/Diapason'
import { BotonPracticar } from '../componentes/entrenador/Entrenador'
import { ManoDedos } from '../componentes/ManoDedos'
import { Selector } from '../componentes/Selector'
import { posicionesDe, RAICES, TIPOS, type Tipo } from '../datos/acordes'
import { useNotas } from '../hooks/useNotas'
import { useTranslation } from '../i18n'
import { usePulsaciones } from '../hooks/usePulsaciones'

export function Acordes() {
  const { t } = useTranslation()
  const [raiz, setRaiz] = useState(0)
  const [tipo, setTipo] = useState<Tipo>('major')
  const [variante, setVariante] = useState(0)
  const { pulsaciones, alPulsar } = usePulsaciones()

  const posiciones = posicionesDe(raiz, tipo)
  const posicion = posiciones[variante]
  const { solfeo, principal, secundaria } = useNotas()
  const cifra = principal(RAICES[raiz]) + TIPOS.find(({ valor }) => valor === tipo)!.sufijo
  const nombre = t.acordes.nombre(RAICES[raiz], secundaria(RAICES[raiz]), tipo)
  const descripcion = t.acordes.descripcion(
    nombre,
    posicion.trastes
      .map((n) => (n < 0 ? t.acordes.apagada : n === 0 ? t.acordes.alAire : t.acordes.traste(n + posicion.trasteBase - 1)))
      .join(', '),
  )
  const raices = RAICES.map((r, i) => {
    const nota = principal(r)
    const apoyo = secundaria(r)
    return {
      clave: r,
      valor: i,
      contenido: (
        <>
          <span className="block font-partitura text-lg leading-tight font-bold md:text-xl">{nota}</span>
          {apoyo !== nota && <span className="block text-xs md:text-sm">{apoyo}</span>}
        </>
      ),
    }
  })
  const tipos = TIPOS.map(({ valor }) => ({ clave: valor, valor, contenido: t.acordes.tipos[valor] }))

  return (
    // En el teléfono, diagrama y controles caben juntos: nombre y mano van al lado del diapasón.
    <div className="mx-auto grid w-full max-w-[480px] grid-cols-[1.4fr_1fr] items-center gap-x-4 gap-y-3 max-sm:-my-4 md:max-w-none md:grid-cols-2 md:gap-x-16 md:gap-y-5 apaisado:my-0 apaisado:max-w-none apaisado:grid-cols-[1.15fr_0.6fr_1.5fr] apaisado:gap-x-4 apaisado:gap-y-2">
      <div className="row-span-2 apaisado:[&>svg]:max-h-[calc(100dvh-5rem)]">
        <Diapason posicion={posicion} pulsaciones={pulsaciones} descripcion={descripcion} />
      </div>

      <div className="flex min-w-0 flex-col gap-2 self-end max-md:items-center max-md:text-center md:flex-row md:items-baseline md:gap-5 apaisado:flex-col apaisado:items-center apaisado:gap-1 apaisado:text-center" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={cifra}
            className={`font-partitura leading-none font-bold whitespace-nowrap ${solfeo ? 'text-[clamp(1.75rem,10vw,2.5rem)] md:text-6xl apaisado:text-3xl' : 'text-[clamp(2.75rem,15vw,3.75rem)] md:text-8xl apaisado:text-5xl'}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.12 }}
          >
            {cifra}
          </motion.p>
        </AnimatePresence>
        <p className="text-polvo md:text-xl apaisado:text-sm apaisado:leading-tight">{nombre}</p>
      </div>

      <div className="max-md:self-start md:col-start-1 md:row-start-3 apaisado:col-start-2 apaisado:row-start-2 apaisado:self-start">
        <ManoDedos usados={posicion.dedos} />
      </div>

      <div className="col-span-2 flex flex-col gap-3 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-2 md:gap-6 apaisado:col-span-1 apaisado:col-start-3 apaisado:row-start-1 apaisado:row-span-2 apaisado:gap-1.5 apaisado:[&_button]:min-h-11">
        <div className="flex items-center justify-between gap-3 md:order-1">
          <Flecha paso={-1} etiqueta={t.acordes.anterior} disabled={variante === 0} onClick={() => setVariante((v) => v - 1)} />
          <p className="text-center text-polvo tabular-nums" aria-live="polite">{t.acordes.posicion(variante + 1, posiciones.length)}</p>
          <Flecha paso={1} etiqueta={t.acordes.siguiente} disabled={variante === posiciones.length - 1} onClick={() => setVariante((v) => v + 1)} />
        </div>
        <Selector
          etiqueta={t.acordes.nota}
          opciones={raices}
          valor={raiz}
          alCambiar={(r) => { setRaiz(r); setVariante(0) }}
          className="grid-cols-6 max-md:gap-1 max-md:[&>button]:px-0 md:[&>button]:min-h-15 apaisado:gap-1 apaisado:[&>button]:min-h-11 apaisado:[&>button]:px-0"
        />
        <Selector
          etiqueta={t.acordes.tipo}
          opciones={tipos}
          valor={tipo}
          alCambiar={(nuevo) => { setTipo(nuevo); setVariante(0) }}
          className="grid-cols-3"
        />
        <div className="grid grid-cols-2 gap-2 md:order-2">
          <Boton variante="principal" className="min-h-14 !px-2" onClick={() => void cargarSonido().then((s) => s.rasguear(posicion, alPulsar)).catch(() => {})}>
            {t.acordes.rasguear}
          </Boton>
          <BotonPracticar cifra={RAICES[raiz] + TIPOS.find(({ valor }) => valor === tipo)!.sufijo} />
        </div>
      </div>
    </div>
  )
}

function Flecha({ paso, etiqueta, ...resto }: { paso: 1 | -1; etiqueta: string; disabled: boolean; onClick: () => void }) {
  return (
    <Boton aria-label={etiqueta} className="flex w-14 items-center justify-center !px-0" {...resto}>
      <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paso < 0 ? 'M12.500 4L6.500 10L12.500 16' : 'M7.500 4L13.500 10L7.500 16'} />
      </svg>
    </Boton>
  )
}
