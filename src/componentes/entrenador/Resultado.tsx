import { useTranslation } from '../../i18n'
import { cifrasDe } from '../../datos/cambios'
import { masDificil, type Cambio, type Oido } from '../../lib/entrenador'
import { aFecha } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { Mascota } from '../practica/Mascota'
import { Grafica } from './Grafica'
import { useNombres } from './piezas'

interface Props {
  cambio: Cambio
  /** Lo que se oyó, si se escuchó. */
  oido: Oido | null
  /** Se dominó justo ahora. */
  logro: boolean
  /** El siguiente del plan; sin él, ya está todo. */
  siguiente?: string
  hoy: string
  alSeguir: (par: string) => void
  alTerminar: () => void
}

/** A qué tempo toca la próxima vez, y qué viene ahora. */
export function Resultado({ cambio, oido, logro, siguiente, hoy, alSeguir, alTerminar }: Props) {
  const { t } = useTranslation()
  const nombres = useNombres()
  const { par, bpm, ultima, intentos, toca } = cambio
  const tocado = intentos.at(-1)!.bpm
  const nota = ultima === 'fuera' ? 'regular' : ultima
  const dias = Math.round((aFecha(toca).getTime() - aFecha(hoy).getTime()) / 86_400_000)
  const flojo = oido && masDificil(oido)
  const titulo = bpm > tocado ? t.entrenador.subes(bpm) : bpm < tocado ? t.entrenador.bajas(bpm) : t.entrenador.sigues(bpm)

  return (
    <div className="flex grow flex-col gap-6 apaisado:grid apaisado:grid-cols-2 apaisado:items-center">
      <div className="my-auto flex flex-col items-center gap-5 text-center apaisado:gap-3">
        {(logro || !siguiente) && nota !== 'mal' && <Mascota animo={logro ? 'celebra' : 'contenta'} />}
        <div role="status">
          <p className="text-polvo">{nombres.cambio(par)}</p>
          <h3 className="mt-1 font-partitura text-3xl font-semibold text-balance">{logro ? t.entrenador.logro : titulo}</h3>
          <p className="mt-2 text-balance text-polvo">{logro ? t.entrenador.logroDetalle(dias) : t.entrenador.animo[nota]}</p>
          {oido && (
            <p className="mt-4 rounded-2xl bg-felpa px-4 py-3 text-balance">
              {t.entrenador.escucha.oidos(oido.bien, oido.total)}.
              {flojo !== null && <span className="block text-polvo">{t.entrenador.escucha.cuesta(nombres.corto(cifrasDe(par)[flojo]), oido.porAcorde[flojo], oido.total / oido.porAcorde.length)}</span>}
            </p>
          )}
        </div>
        {intentos.length > 1 && <Grafica intentos={intentos} />}
      </div>
      <div className="flex flex-col gap-2">
        <Boton variante="principal" className="min-h-14 w-full !rounded-2xl" onClick={() => (siguiente ? alSeguir(siguiente) : alTerminar())}>
          {siguiente ? t.entrenador.sigue(nombres.cambio(siguiente)) : t.entrenador.terminar}
        </Boton>
        <Boton className="min-h-14 w-full !rounded-2xl" onClick={() => alSeguir(par)}>{t.entrenador.otraVez(bpm)}</Boton>
      </div>
    </div>
  )
}
