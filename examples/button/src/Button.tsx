import type { ReactNode } from 'react'
import styles, { type Variants } from './Button.module.css'

type Root = Variants['root']

interface ButtonProps {
  variant?: Root['data-variant']
  size?: Root['data-size']
  children: ReactNode
}

export function Button({ variant, size, children }: ButtonProps) {
  return (
    <button type="button" className={styles.root} data-variant={variant} data-size={size}>
      {children}
    </button>
  )
}
