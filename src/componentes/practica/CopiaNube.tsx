import { useState, useSyncExternalStore } from 'react'
import { useTranslation } from '../../i18n'
import { anotarFallo } from '../../lib/diagnostics'
import { nubeDisponible } from '../../lib/supabase'
import { entrarConGoogle, estadoNube, salir, suscribirNube } from '../../lib/sync'
import { Boton } from '../Boton'

export function CopiaNube() {
  const { t } = useTranslation()
  const { conSesion, etiqueta } = useSyncExternalStore(suscribirNube, estadoNube)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)

  if (!nubeDisponible) return <p className="text-sm text-polvo">{t.nube.soloNavegador}</p>

  const pulsar = async () => {
    setOcupado(true)
    setFallo(false)
    try {
      await (conSesion ? salir() : entrarConGoogle())
    } catch (e) {
      anotarFallo(e, 'cloud')
      setFallo(true)
    }
    setOcupado(false)
  }

  return (
    <section aria-label="Google" className="flex flex-col gap-3 rounded-2xl bg-felpa p-4">
      <Boton onClick={pulsar} disabled={ocupado}>
        {conSesion ? t.nube.salir : t.nube.entrar}
      </Boton>
      <p role="status" className="text-center text-sm text-polvo">{t.nube.estados[etiqueta]}</p>
      {fallo && <p role="alert" className="text-sm text-alto">{t.nube.fallo}</p>}
      <p className="text-sm text-polvo">
        {t.nube.detalle}
      </p>
    </section>
  )
}
