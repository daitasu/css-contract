/** tokens.css の変数を接頭辞でまとめたグループ。文字列なら接頭辞だけの指定。 */
export type TokenGroup =
  | `--${string}`
  | {
      prefix: `--${string}`
      /** トークンの値を px 換算でこの倍数に限る（1rem = 16px）。 */
      multipleOf?: number
    }

/**
 * プロパティに許す値。
 * - `'spacing'`: そのグループのトークンだけ
 * - `['none', 'flex']`: 並べた値だけ
 * - `{ token, allow }`: トークンに加えて、並べた値も許す
 * - `{ forbid }`: プロパティごと禁止し、理由をエラーに出す
 */
export type PropertyRule<Group extends string = string> =
  | Group
  | readonly string[]
  | { token: Group | readonly Group[]; allow?: readonly string[] }
  | { forbid: string }

export interface Config<Group extends string = string> {
  /** トークンを定義した普通の CSS。この設定ファイルからの相対パス。 */
  tokens: string | readonly string[]
  theme: Record<Group, TokenGroup>
  /** キーは CSS のプロパティ名。`*` が使える。完全一致、長いパターンの順に優先する。 */
  properties: Record<string, PropertyRule<NoInfer<Group>>>
  /** CSS のプロパティ名と値の構文も検査する。既定は true。 */
  syntax?: boolean
}

export function defineConfig<const Group extends string>(config: Config<Group>): Config<Group> {
  return config
}
