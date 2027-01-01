// TypeScript 7.1 の content mapper プロトコルのうち、使う部分だけ。
// 全体は typescript/schemas/contentmapper.schema.json を参照。

export const SpanMapKind = { Verbatim: 0, Atom: 1, Alias: 2 } as const

export type SpanMapping = [
  virtualStart: number,
  virtualLength: number,
  originalStart: number,
  originalLength: number,
  kind: (typeof SpanMapKind)[keyof typeof SpanMapKind]
]

export interface MapperDiagnostic {
  messageText: string
  start: number
  length: number
  code: number
}

export interface TransformResult {
  text: string
  extension: '.ts'
  mappings?: SpanMapping[]
  /** 構文エラー専用。これを返すと tsc は型検査に進まないので、規約違反には使わない。 */
  diagnostics?: MapperDiagnostic[]
}

export interface OpenProjectParams {
  configFileName: string
  projectHandle: string
  options?: { config?: string }
}

export interface OpenProjectResult {
  configIdentity: string
  watchedFiles: string[]
  optionDiagnostics?: { path: (string | number)[]; messageText: string; code: number }[]
}

export interface TransformParams {
  fileName: string
  content: string
  projectHandle: string
}
