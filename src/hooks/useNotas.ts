import { useTranslation, type Textos } from '../i18n'
import { useAjustesLocales } from '../lib/ajustesLocales'

/** Nombres de las notas según la notación elegida: el principal va en grande y el otro, de apoyo. */
export function useNotas() {
  const { t, idioma } = useTranslation()
  const solfeo = useAjustesLocales().notacion === 'solfeo'
  const latina = (cifra: string) => t.notas[cifra[0] as keyof Textos['notas']] + cifra.slice(1)
  return {
    solfeo,
    principal: (cifra: string) => (solfeo ? latina(cifra) : cifra),
    // En inglés las letras ya son los nombres: no hace falta apoyo.
    secundaria: (cifra: string) => (solfeo || idioma === 'en' ? cifra : latina(cifra)),
  }
}
