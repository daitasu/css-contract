# css-contract

CSS Modules の値・トークン・variant を `tsc` だけで縛る、TypeScript 7.1 の content mapper です。

CSS は標準のまま書き、規約は設定ファイル 1 つに置きます。独自の class 名もランタイムもないので、やめるときは設定を消すだけです。CSS はそのまま残ります。

```css
.root {
  padding: 13px;
}
```

```
Button.module.css(2,12): error TS2322: Type '"13px"' is not assignable to type '"0" | Spacing'.
```

## 使い方

TypeScript 7.1 以上と Node.js 22.18 以上が必要です。まだ npm には公開していません。

`tsconfig.json` に登録します。

```json
{
  "contentMappers": [{ "package": "css-contract" }],
  "include": ["src", "src/**/*.module.css", "css-contract.config.ts"]
}
```

`include` に `.module.css` を入れると、どこからも import されていない CSS も検査します。

検査には `--runExternalCode` が要ります。content mapper は外部のプログラムなので、TypeScript が明示的な許可を求めるためです。

```sh
tsc --noEmit --runExternalCode
```

## 設定

`tsconfig.json` と同じ場所に `css-contract.config.ts` を置きます。

```ts
import { defineConfig } from 'css-contract'

export default defineConfig({
  tokens: './src/tokens.css',
  theme: {
    spacing: { prefix: '--space-', multipleOf: 8 },
    color: '--color-'
  },
  properties: {
    'padding*': { token: 'spacing', allow: ['0'] },
    '*color': { token: 'color', allow: ['transparent', 'currentColor'] },
    display: ['none', 'block', 'flex', 'grid'],
    background: { forbid: 'background-color を使う' }
  }
})
```

| 項目 | 内容 | 参考にしたもの |
|---|---|---|
| `tokens` | トークンを定義した普通の CSS | Tailwind v4 の `@theme`。独自の at-rule は使わず `:root` に書く |
| `theme` | 変数の接頭辞ごとにグループ名を付ける。`multipleOf` はトークン自体の値を縛る | Tailwind の `theme` と名前空間 |
| `properties` | プロパティごとに選べる値を並べる | vanilla-extract (sprinkles) の `defineProperties` |
| `syntax` | CSS のプロパティ名と値の構文も検査する。既定は `true` | |

`properties` のキーには `*` が使えます。完全一致、長いパターンの順に優先します。

## variant

`[data-*]` セレクタから型を作ります。

```css
.root[data-variant='danger'] {
  background-color: var(--color-bg-danger);
}
```

```tsx
import styles, { type Variants } from './Button.module.css'

type Variant = Variants['root']['data-variant'] // 'danger' | undefined
```

## 例外

直前のコメントに理由を書くと、その 1 宣言だけ検査しません。理由がないとエラーです。

```css
/* css-contract-ignore: 外部ウィジェットの余白に合わせる */
padding: 13px;
```

## 制限

- `border: 1px solid #ccc` のような一括指定の中の色は、`*color` では縛れません。`border: { forbid: '...' }` で個別指定に寄せてください。
- `localsConvention`、`@value`、Sass、Less には対応していません。
- 設定ファイルから import した別ファイルの変更は検知しません。
- 未使用の class は検出しません。

## 開発

```sh
npm ci
npm test
npm run example:check
```

`examples/button` に Vite と React の例があります。
