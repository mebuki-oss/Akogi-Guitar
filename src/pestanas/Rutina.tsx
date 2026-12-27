import { useCallback, useState } from 'react'
import { Boton } from '../componentes/Boton'
import { AvisoRegistro, type Registrada } from '../componentes/practica/AvisoRegistro'
import { AvisoSinGuardar } from '../componentes/practica/AvisoSinGuardar'
import { FormularioSesion } from '../componentes/practica/FormularioSesion'
import { Hoja } from '../componentes/practica/Hoja'
import { Rutina } from '../componentes/practica/Rutina'
import { useHoy, usePractica } from '../hooks/usePractica'
import { useTranslation } from '../i18n'
import { borrarSesion, registrarSesion, type Categoria } from '../lib/practiceStore'

/** La práctica del día a día: la rutina y el registro de sesiones. La racha y el mapa están en Perfil. */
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
      <Rutina datos={datos} hoy={hoy} />
      <Boton className="min-h-14 !rounded-2xl apaisado:sticky apaisado:top-3 apaisado:col-start-2 apaisado:min-h-12" onClick={() => setAbierta(true)}>
        + {t.practica.registrar}
      </Boton>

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
