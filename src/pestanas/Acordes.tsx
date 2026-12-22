import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { rasguear } from '../audio/cuerdas'
import { Boton } from '../componentes/Boton'
import { Diapason } from '../componentes/Diapason'
import { ManoDedos } from '../componentes/ManoDedos'
import { Selector } from '../componentes/Selector'
import { posicionesDe, RAICES, TIPOS, type Tipo } from '../datos/acordes'
import { nombreNota, useTranslation } from '../i18n'
import { usePulsaciones } from '../hooks/usePulsaciones'

export function Acordes() {
  const { t } = useTranslation()
  const [raiz, setRaiz] = useState(0)
  const [tipo, setTipo] = useState<Tipo>('major')
  const [variante, setVariante] = useState(0)
  const { pulsaciones, alPulsar } = usePulsaciones()

  const posiciones = posicionesDe(raiz, tipo)
  const posicion = posiciones[variante]
  const cifra = RAICES[raiz] + TIPOS.find(({ valor }) => valor === tipo)!.sufijo
  const nombre = t.acordes.nombre(RAICES[raiz], nombreNota(t, RAICES[raiz]), tipo)
  const descripcion = t.acordes.descripcion(
    nombre,
    posicion.trastes
      .map((n) => (n < 0 ? t.acordes.apagada : n === 0 ? t.acordes.alAire : t.acordes.traste(n + posicion.trasteBase - 1)))
      .join(', '),
  )
  const raices = RAICES.map((r, i) => {
    const nota = nombreNota(t, r)
    return {
      clave: r,
      valor: i,
      contenido: (
        <>
          <span className="block font-partitura text-xl leading-tight font-bold">{r}</span>
          {nota !== r && <span className="block text-sm">{nota}</span>}
        </>
      ),
    }
  })
  const tipos = TIPOS.map(({ valor }) => ({ clave: valor, valor, contenido: t.acordes.tipos[valor] }))

  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <div>
        <Diapason posicion={posicion} pulsaciones={pulsaciones} descripcion={descripcion} />
        <ManoDedos usados={posicion.dedos} />
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex items-baseline gap-5" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p
              key={cifra}
              className="font-partitura text-8xl leading-none font-bold"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.18 }}
            >
              {cifra}
            </motion.p>
          </AnimatePresence>
          <p className="text-xl text-polvo">{nombre}</p>
        </div>

        <Selector
          etiqueta={t.acordes.nota}
          opciones={raices}
          valor={raiz}
          alCambiar={(r) => { setRaiz(r); setVariante(0) }}
          className="grid-cols-4 sm:grid-cols-6 [&>button]:min-h-15"
        />
        <Selector
          etiqueta={t.acordes.tipo}
          opciones={tipos}
          valor={tipo}
          alCambiar={(nuevo) => { setTipo(nuevo); setVariante(0) }}
          className="grid-cols-3"
        />

        <div className="flex items-center justify-between gap-3">
          <Boton className="!px-4" onClick={() => setVariante((v) => v - 1)} disabled={variante === 0}>{t.acordes.anterior}</Boton>
          <p className="text-center text-polvo tabular-nums min-[360px]:whitespace-nowrap" aria-live="polite">{t.acordes.posicion(variante + 1, posiciones.length)}</p>
          <Boton className="!px-4" onClick={() => setVariante((v) => v + 1)} disabled={variante === posiciones.length - 1}>{t.acordes.siguiente}</Boton>
        </div>

        <Boton variante="principal" className="min-h-14" onClick={() => void rasguear(posicion, alPulsar)}>
          {t.acordes.rasguear}
        </Boton>
      </div>
    </div>
  )
}
