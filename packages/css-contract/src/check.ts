import * as csstree from 'css-tree'
import type { AtRule, Declaration, Root } from 'postcss'
import valueParser from 'postcss-value-parser'
import type { Contract } from './config.ts'

/** TypeScript に `["text"] satisfies [type]` として検査させる 1 件。 */
export interface Check {
  text: string
  type: string
  start: number
  length: number
}

const quote = JSON.stringify
const wideKeywords = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer'])
/** 中身がプロパティではなく記述子の at-rule。 */
const descriptorRules = new Set([
  'font-face', 'property', 'counter-style', 'page', 'font-palette-values', 'view-transition'
])
const ignorePattern = /^css-contract-ignore\b:?\s*(.*)$/s

export const typeName = (group: string): string => group.charAt(0).toUpperCase() + group.slice(1)

export function collectChecks(root: Root, contract: Contract): Check[] {
  const checks: Check[] = []

  root.walkComments((comment) => {
    const match = ignorePattern.exec(comment.text)
    if (match && !match[1]) {
      const start = comment.source?.start?.offset ?? 0
      const length = (comment.source?.end?.offset ?? start + 1) - start
      checks.push({ text: comment.text, type: forbidden('css-contract-ignore: のあとに理由を書く'), start, length })
    }
  })

  root.walkDecls((decl) => {
    const previous = decl.prev()
    if (previous?.type === 'comment' && ignorePattern.exec(previous.text)?.[1]) return
    checkDeclaration(decl, contract, checks)
  })
  return checks
}

const forbidden = (reason: string) => `Forbidden<${quote(reason)}>`

function checkDeclaration(decl: Declaration, contract: Contract, checks: Check[]): void {
  const start = decl.source?.start?.offset ?? 0
  const valueStart = start + decl.prop.length + (decl.raws.between?.length ?? 1)
  // コメントを含む値は postcss が取り除くので、位置がずれないよう元の文字列を使う。
  const value = decl.raws.value?.raw ?? decl.value
  const property = decl.prop.toLowerCase()
  const onProperty = (type: string) =>
    checks.push({ text: decl.prop, type, start, length: decl.prop.length })
  const onValue = (type: string) =>
    checks.push({ text: value, type, start: valueStart, length: value.length })

  const groupOf = (name: string) => contract.prefixes.find(([prefix]) => name.startsWith(prefix))?.[1]

  if (decl.prop.startsWith('--')) {
    if (groupOf(decl.prop)) onProperty(forbidden('トークンは tokens に指定した CSS でだけ定義する'))
    checkReferences(value, valueStart, groupOf, contract, checks)
    return
  }
  if (property === 'composes') return
  const parent = decl.parent as AtRule | undefined
  if (parent?.type === 'atrule' && descriptorRules.has(parent.name.toLowerCase())) return

  if (contract.syntax && !property.startsWith('-') && !csstree.lexer.getProperty(property)) {
    onProperty('CssProperty')
    return
  }

  const rule = contract.ruleFor(property)
  if (rule == null) {
    checkReferences(value, valueStart, groupOf, contract, checks)
    if (contract.syntax && !property.startsWith('-') && !isValidValue(property, value)) {
      onValue(`CssValue<${quote(property)}>`)
    }
    return
  }

  if (typeof rule === 'object' && 'forbid' in rule) {
    onProperty(forbidden(rule.forbid))
    return
  }

  const [groups, allow] =
    typeof rule === 'string'
      ? [[rule], []]
      : 'token' in rule
        ? [[rule.token].flat() as string[], rule.allow ?? []]
        : [[], rule as readonly string[]]
  const type = [...groups.map(typeName), ...allow.map((item) => quote(item))].join(' | ') || 'never'
  for (const node of valueParser(value).nodes) {
    if (node.type === 'space' || node.type === 'div' || node.type === 'comment') continue
    const text = valueParser.stringify(node)
    if (wideKeywords.has(text.toLowerCase())) continue
    checks.push({ text, type, start: valueStart + node.sourceIndex, length: text.length })
  }
}

/** 規約のないプロパティでも、存在しないトークンの参照は見つける。 */
function checkReferences(
  value: string,
  valueStart: number,
  groupOf: (name: string) => string | undefined,
  contract: Contract,
  checks: Check[]
): void {
  valueParser(value).walk((node) => {
    if (node.type !== 'function' || node.value.toLowerCase() !== 'var') return
    const name = node.nodes.find((child) => child.type === 'word')
    const group = name && groupOf(name.value)
    if (!name || !group || contract.groups.get(group)?.has(name.value)) return
    checks.push({
      text: `var(${name.value})`,
      type: typeName(group),
      start: valueStart + name.sourceIndex,
      length: name.value.length
    })
  })
}

function isValidValue(property: string, value: string): boolean {
  // 展開後の値が分からないものは検査できない。
  if (/\b(?:var|env|attr)\(/i.test(value)) return true
  return !csstree.lexer.matchProperty(property, value).error
}

export function cssProperties(): string[] {
  // `properties` は @types/css-tree に載っていない。
  const { properties } = csstree.lexer as unknown as { properties: Record<string, unknown> }
  return Object.keys(properties).filter((name) => !name.startsWith('-'))
}
