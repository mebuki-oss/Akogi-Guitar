import { AFINACIONES } from '../datos/afinaciones'
import { useAjustesLocales } from '../lib/ajustesLocales'

/** Las cuerdas de la afinación elegida en el afinador. */
export const useCuerdas = () => AFINACIONES[useAjustesLocales().selectedTuning]
