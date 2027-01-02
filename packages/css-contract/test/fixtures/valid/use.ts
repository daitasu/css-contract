import styles, { type Variants } from './a.module.css'

export const names: string[] = [styles.root, styles.icon, styles.label]
export const root: Variants['root'] = { 'data-variant': 'danger', 'data-open': '', 'data-size': 'sm' }
export const label: Variants['label'] = {}
// @ts-expect-error :global の class は export されない
styles.legacy
