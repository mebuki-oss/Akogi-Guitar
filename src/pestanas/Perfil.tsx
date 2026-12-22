import { Ajustes } from '../componentes/practica/Ajustes'
import { AvisoSinGuardar } from '../componentes/practica/AvisoSinGuardar'
import { Cabecera } from '../componentes/practica/Cabecera'
import { CopiaNube } from '../componentes/practica/CopiaNube'
import { MapaCalor } from '../componentes/practica/MapaCalor'
import { useHoy, usePractica } from '../hooks/usePractica'

/** Progreso, cuenta y preferencias. */
export function Perfil() {
  const { datos } = usePractica()
  const hoy = useHoy()

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-12 pb-6">
      <AvisoSinGuardar />
      <Cabecera datos={datos} hoy={hoy} />
      <MapaCalor sesiones={datos.sesiones} hoy={hoy} />
      <CopiaNube />
      <Ajustes datos={datos} />
    </div>
  )
}
