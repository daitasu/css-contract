import postcss, { CssSyntaxError, type Root } from 'postcss'
import { collectChecks, cssProperties, typeName } from './check.ts'
import { collectClasses } from './classes.ts'
import type { Contract } from './config.ts'
import { type SpanMapping, SpanMapKind, type TransformResult } from './protocol.ts'

const quote = JSON.stringify
const union = (items: Iterable<string>) => [...items].map((item) => quote(item)).join(' | ') || 'never'

/** `.module.css` を、型検査用の仮想 TypeScript に変換する。 */
export function transform(css: string, contract?: Contract): TransformResult {
  let root: Root
  try {
    root = postcss.parse(css)
  } catch (error) {
    if (!(error instanceof CssSyntaxError)) throw error
    return {
      // 書きかけの CSS で import 側まで壊れないよう、class は何でも通す。
      text: 'declare const styles: { readonly [name: string]: string };\nexport default styles;\nexport type Variants = any;\n',
      extension: '.ts',
      diagnostics: [
        { messageText: error.reason, start: Math.min(error.input?.offset ?? 0, Math.max(css.length - 1, 0)), length: 1, code: 1000 }
      ]
    }
  }

  let text = ''
  const mappings: SpanMapping[] = []
  function emitMapped(code: string, start: number, length: number): void {
    mappings.push([text.length, code.length, start, length, SpanMapKind.Atom])
    text += code
  }

  const classes = collectClasses(root)
  text += 'declare const styles: {\n'
  for (const { name, offset } of classes.values()) {
    text += '  readonly '
    emitMapped(quote(name), offset, name.length)
    text += ': string;\n'
  }
  text += '};\nexport default styles;\n'

  text += 'export type Variants = {\n'
  for (const { name, variants } of classes.values()) {
    const fields = [...variants].map(([attribute, values]) => `${quote(attribute)}?: ${union(values)}`)
    text += `  ${quote(name)}: { ${fields.join('; ')} };\n`
  }
  text += '};\n'

  if (contract) {
    const checks = collectChecks(root, contract)
    for (const [group, names] of contract.groups) {
      text += `type ${typeName(group)} = ${union([...names].map((name) => `var(${name})`))};\n`
    }
    text += 'interface Forbidden<Reason extends string> { readonly reason: Reason }\n'
    text += 'interface CssValue<Property extends string> { readonly property: Property }\n'
    if (checks.some((check) => check.type === 'CssProperty')) {
      text += `type CssProperty = ${union(cssProperties())};\n`
    }
    for (const { length, start, text: value, type } of checks) {
      // 配列の要素にすると、エラーの位置が値そのものになる。`"x" satisfies T` だと
      // satisfies キーワードの位置に出て、CSS の行へ戻せない。
      text += ';['
      emitMapped(quote(value), start, length)
      text += `] satisfies [${type}];\n`
    }
  }

  return { text, extension: '.ts', mappings }
}
