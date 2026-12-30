import { motion, type HTMLMotionProps } from 'motion/react'

interface Props extends HTMLMotionProps<'button'> {
  variante?: 'principal' | 'secundario'
}

const ESTILOS = {
  principal: 'bg-laton text-palisandro hover:brightness-110',
  secundario: 'bg-felpa-2 text-hueso hover:bg-costura',
}

export function Boton({ variante = 'secundario', className = '', ...resto }: Props) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 600, damping: 25 }}
      className={`min-h-12 rounded-lg px-5 text-base font-semibold transition-[background-color,filter,opacity] active:opacity-100 disabled:cursor-default disabled:opacity-40 ${ESTILOS[variante]} ${className}`}
      {...resto}
    />
  )
}
