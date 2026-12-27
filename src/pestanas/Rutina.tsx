import { useCallback, useState } from 'react'
import { Boton } from '../componentes/Boton'
import { Canciones } from '../componentes/canciones/Canciones'
import { Entrenador } from '../componentes/entrenador/Entrenador'
import { Avance } from '../componentes/practica/Avance'
import { AvisoRegistro, type Registrada } from '../componentes/practica/AvisoRegistro'
import { AvisoSinGuardar } from '../componentes/practica/AvisoSinGuardar'
import { FormularioSesion } from '../componentes/practica/FormularioSesion'
import { Hoja } from '../componentes/practica/Hoja'
import { Rutina } from '../componentes/practica/Rutina'
import { useHoy, usePractica } from '../hooks/usePractica'
import { useTranslation } from '../i18n'
import { agruparPorDia, borrarSesion, minutosDelDia, registrarSesion, type Categoria } from '../lib/practiceStore'

/** Lo que toca hacer hoy: la rutina y el registro de sesiones. */
export function VistaRutina() {
  const { t } = useTranslation()
  const { datos } = usePractica()
  const hoy = useHoy()
  const [abierta, setAbierta] = useState(false)
  const [registrada, setRegistrada] = useState<Registrada | null>(null)
  const cerrar = () => setAbierta(false)
  const ocultarAviso = useCallback(() => setRegistrada(null), [])

  const registrar = (categoria: Categoria, minutos: number) => {
    const id = registrarSesion(categoria, minutos)
    setRegistrada({ id, categoria, minutos })
    cerrar()
  }

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-8 pb-6 apaisado:grid apaisado:max-w-[860px] apaisado:grid-cols-[1fr_minmax(13rem,0.55fr)] apaisado:items-start apaisado:gap-x-6 apaisado:gap-y-0 apaisado:pt-2 apaisado:pb-3">
      <AvisoSinGuardar />
      <div className="flex flex-col gap-6 apaisado:gap-3">
        <Entrenador />
        <Canciones />
        <Rutina datos={datos} hoy={hoy} />
      </div>
      <div className="flex flex-col apaisado:sticky apaisado:top-3 apaisado:col-start-2 apaisado:row-span-2 apaisado:row-start-1 apaisado:gap-4 apaisado:rounded-2xl apaisado:bg-felpa apaisado:p-4">
        {/* En horizontal acompaña a la lista; en vertical el avance está en Perfil. */}
        <div className="hidden apaisado:block">
          <p className="mb-2 text-polvo">{t.practica.avance}</p>
          <Avance minutos={minutosDelDia(agruparPorDia(datos.sesiones).get(hoy))} meta={datos.meta} />
        </div>
        <Boton className="min-h-14 !rounded-2xl apaisado:min-h-12 apaisado:!rounded-xl apaisado:!px-3" onClick={() => setAbierta(true)}>
          + {t.practica.registrar}
        </Boton>
      </div>

      <Hoja titulo={t.practica.registrar} abierta={abierta} alCerrar={cerrar}>
        <FormularioSesion alRegistrar={registrar} />
      </Hoja>
      <AvisoRegistro
        registrada={registrada}
        alOcultar={ocultarAviso}
        alDeshacer={(id) => { borrarSesion(id); ocultarAviso() }}
      />
    </div>
  )
}
