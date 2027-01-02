import postcss from 'postcss'
import type { TokenGroup } from './index.ts'

export interface Token {
  name: string
  value: string
  line: number
}

export function parseTokens(css: string): Token[] {
  const tokens: Token[] = []
  postcss.parse(css).walkDecls(/^--/, (decl) => {
    tokens.push({ name: decl.prop, value: decl.value, line: decl.source?.start?.line ?? 1 })
  })
  return tokens
}

export const prefixOf = (group: TokenGroup): string =>
  typeof group === 'string' ? group : group.prefix

function toPx(value: string): number | undefined {
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(px|rem)?$/.exec(value.trim())
  if (!match) return
  const number = Number(match[1])
  if (match[2] === 'rem') return number * 16
  if (match[2] === 'px' || number === 0) return number
}

/** `multipleOf` に反するトークンの説明を返す。 */
export function checkScale(tokens: Token[], theme: Record<string, TokenGroup>, file: string): string[] {
  const errors: string[] = []
  for (const group of Object.values(theme)) {
    if (typeof group === 'string' || group.multipleOf == null) continue
    for (const { line, name, value } of tokens) {
      if (!name.startsWith(group.prefix)) continue
      const px = toPx(value)
      if (px == null || px % group.multipleOf !== 0) {
        errors.push(`${file}:${line} ${name}: ${value} は ${group.multipleOf}px の倍数ではありません`)
      }
    }
  }
  return errors
}
