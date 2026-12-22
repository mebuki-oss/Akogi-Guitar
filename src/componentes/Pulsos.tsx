import { motion } from 'motion/react'
import type { Acento } from '../datos/compases'

const TAMANOS: Record<Acento, string> = { fuerte: 'size-7', medio: 'size-5', debil: 'size-3.5' }

export function Pulsos({ acentos, pulso }: { acentos: Acento[]; pulso: number | null }) {
  return (
    <div className="flex h-10 items-center justify-center gap-5" aria-hidden="true">
      {acentos.map((acento, i) => (
        <motion.span
          key={i}
          className={`rounded-full ${TAMANOS[acento]}`}
          initial={false}
          animate={{ scale: i === pulso ? 1.3 : 1 }}
          style={{
            backgroundColor: i === pulso ? 'var(--laton)' : 'var(--costura)',
            transition: `background-color ${i === pulso ? 0.03 : 0.3}s`,
          }}
          transition={{ duration: i === pulso ? 0.03 : 0.3 }}
        />
      ))}
    </div>
  )
}
