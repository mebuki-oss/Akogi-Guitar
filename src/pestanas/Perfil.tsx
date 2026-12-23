import { useState } from 'react'
import { Ajustes } from '../componentes/practica/Ajustes'
import { AvisoSinGuardar } from '../componentes/practica/AvisoSinGuardar'
import { Cabecera } from '../componentes/practica/Cabecera'
import { CopiaNube } from '../componentes/practica/CopiaNube'
import { Hoja } from '../componentes/practica/Hoja'
import { MapaCalor } from '../componentes/practica/MapaCalor'
import { useHoy, usePractica } from '../hooks/usePractica'
import { useTranslation } from '../i18n'

/** Progreso y cuenta; los ajustes se abren en su propio panel. */
export function Perfil() {
  const { t } = useTranslation()
  const { datos } = usePractica()
  const hoy = useHoy()
  const [ajustando, setAjustando] = useState(false)

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-12 pb-6 apaisado:grid apaisado:max-w-[860px] apaisado:grid-cols-2 apaisado:items-start apaisado:gap-x-8 apaisado:gap-y-5 apaisado:pt-2 apaisado:pb-3 apaisado:[&>section]:col-start-2 apaisado:[&>section:first-of-type]:col-start-1 apaisado:[&>section:first-of-type]:row-span-2">
      <AvisoSinGuardar />
      <Cabecera datos={datos} hoy={hoy} alAjustar={() => setAjustando(true)} />
      <MapaCalor sesiones={datos.sesiones} hoy={hoy} />
      <CopiaNube />
      <Hoja titulo={t.ajustes.titulo} abierta={ajustando} alCerrar={() => setAjustando(false)}>
        <Ajustes datos={datos} />
      </Hoja>
    </div>
  )
}
