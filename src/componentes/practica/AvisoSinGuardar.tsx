import { usePractica } from '../../hooks/usePractica'
import { useTranslation } from '../../i18n'

export function AvisoSinGuardar() {
  const { t } = useTranslation()
  return usePractica().sinGuardar && <p role="alert" className="text-alto">{t.practica.sinGuardar}</p>
}
