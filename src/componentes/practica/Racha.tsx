import { useTranslation } from '../../i18n'
import { agruparPorDia, calcularRacha, minutosDelDia, type DatosPractica } from '../../lib/practiceStore'
import { Avance } from './Avance'

/** La racha y lo que se lleva hoy, en dos líneas. En Perfil sale con la púa (Cabecera). */
export function Racha({ datos: { sesiones, meta }, hoy, className = '' }: { datos: DatosPractica; hoy: string; className?: string }) {
  const { t } = useTranslation()
  return (
    <section className={className}>
      <p className="mb-2 flex items-baseline gap-2 text-polvo">
        <strong className="font-partitura text-3xl leading-none font-bold text-hueso">{t.practica.dias(calcularRacha(sesiones, hoy))}</strong>
        {t.practica.deRacha}
      </p>
      <Avance minutos={minutosDelDia(agruparPorDia(sesiones).get(hoy))} meta={meta} />
    </section>
  )
}
