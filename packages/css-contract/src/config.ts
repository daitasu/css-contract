import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Config, PropertyRule } from './index.ts'
import { checkScale, parseTokens, prefixOf } from './tokens.ts'

export interface Contract {
  /** グループ名 → トークン名 */
  groups: Map<string, Set<string>>
  prefixes: [prefix: string, group: string][]
  ruleFor(property: string): PropertyRule | undefined
  syntax: boolean
}

export interface LoadResult {
  /** 設定を読めなかったときは undefined。class 名の型だけは出せる。 */
  contract?: Contract
  errors: string[]
  identity: string
  watchedFiles: string[]
}

const defaultNames = ['ts', 'mts', 'js', 'mjs'].map((ext) => `css-contract.config.${ext}`)

export function createContract(config: Config, tokenNames: string[]): Contract {
  const prefixes = Object.entries(config.theme)
    .map(([group, value]): [string, string] => [prefixOf(value), group])
    .sort(([a], [b]) => b.length - a.length)
  const groups = new Map(Object.keys(config.theme).map((group) => [group, new Set<string>()]))
  for (const name of tokenNames) {
    const group = prefixes.find(([prefix]) => name.startsWith(prefix))?.[1]
    if (group) groups.get(group)?.add(name)
  }

  const patterns = Object.entries(config.properties)
    .filter(([key]) => key.includes('*'))
    .sort(([a], [b]) => b.length - a.length)
    .map(([key, rule]): [RegExp, PropertyRule] => [
      new RegExp(`^${key.split('*').map(escapeRegExp).join('.*')}$`),
      rule
    ])

  return {
    groups,
    prefixes,
    syntax: config.syntax ?? true,
    ruleFor: (property) =>
      Object.hasOwn(config.properties, property)
        ? config.properties[property]
        : patterns.find(([pattern]) => pattern.test(property))?.[1]
  }
}

function escapeRegExp(text: string): string {
  return text.replaceAll(/[$()*+.?[\\\]^{|}]/g, '\\$&')
}

function validate(config: Config): string[] {
  const errors: string[] = []
  for (const group of Object.keys(config.theme)) {
    if (!/^[a-z][\dA-Za-z]*$/.test(group)) {
      errors.push(`theme.${group}: グループ名は小文字で始まる英数字にしてください`)
    }
  }
  for (const [property, rule] of Object.entries(config.properties)) {
    const used =
      typeof rule === 'string' ? [rule] : 'token' in rule ? [rule.token].flat() : []
    for (const group of used) {
      if (!Object.hasOwn(config.theme, group as string)) {
        errors.push(`properties['${property}']: theme に '${group}' がありません`)
      }
    }
  }
  return errors
}

export async function loadConfig(tsconfig: string, option?: string): Promise<LoadResult> {
  const cwd = path.dirname(tsconfig)
  const candidates = (option ? [option] : defaultNames).map((name) => path.resolve(cwd, name))
  const file = candidates.find((candidate) => existsSync(candidate))
  const hash = createHash('sha256')
  const watchedFiles = file ? [file] : candidates
  if (!file) {
    return {
      errors: [`設定ファイルが見つかりません: ${candidates.map((c) => path.relative(cwd, c)).join(', ')}`],
      identity: 'missing',
      watchedFiles
    }
  }

  try {
    const source = readFileSync(file)
    hash.update(source)
    // 同じプロセスのまま設定が変わることがあるので、内容ごとに URL を変えて読み直す。
    const version = createHash('sha256').update(source).digest('hex')
    const module = await import(`${pathToFileURL(file).href}?v=${version}`)
    const config: Config = module.default
    const errors = validate(config)
    const names: string[] = []
    for (const entry of [config.tokens].flat() as string[]) {
      const tokenFile = path.resolve(path.dirname(file), entry)
      watchedFiles.push(tokenFile)
      const css = readFileSync(tokenFile, 'utf8')
      hash.update(css)
      const tokens = parseTokens(css)
      names.push(...tokens.map((token) => token.name))
      errors.push(...checkScale(tokens, config.theme, path.relative(cwd, tokenFile)))
    }
    return {
      contract: createContract(config, names),
      errors,
      identity: hash.digest('hex'),
      watchedFiles
    }
  } catch (error) {
    return {
      errors: [`${path.relative(cwd, file)} を読めません: ${error instanceof Error ? error.message : error}`],
      identity: hash.update('error').digest('hex'),
      watchedFiles
    }
  }
}
