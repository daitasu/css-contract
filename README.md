<div align="center">
  <img src="assets/logo.svg" alt="css-contract のロゴ" width="120">
  <h1>css-contract</h1>
  <p><b>CSS Modules の値、トークン、variant を、<code>tsc</code> だけで縛る。</b></p>
  <p>
    <img src="https://img.shields.io/badge/TypeScript-7.1-3178C6?style=for-the-badge&logoColor=white&logo=typescript" alt="TypeScript">
    <img src="https://img.shields.io/badge/CSS%20Modules-000000?style=for-the-badge&logoColor=white&logo=cssmodules" alt="CSS Modules">
    <img src="https://img.shields.io/badge/PostCSS-DD3A0A?style=for-the-badge&logoColor=white&logo=postcss" alt="PostCSS">
    <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2022.18-5FA04E?style=for-the-badge&logoColor=white&logo=nodedotjs" alt="Node.js">
  </p>
  <img src="assets/screenshot.svg" alt="CSS の生の値と typo、variant の typo を tsc が報告している画面" width="888">
  <p><sub>サンプルの CSS に対する実際の <code>tsc</code> の出力。</sub></p>
</div>

TypeScript 7.1 の content mapper として動く。CSS は標準のまま書き、規約は設定ファイル 1 つに置く。独自の class 名もランタイムもないので、やめるときは設定を消すだけで済み、CSS はそのまま残る。

## 検査すること

| 書いたもの | 結果 |
| --- | --- |
| `padding: 13px` | トークン以外の値なのでエラー |
| `padding: var(--space-9)` | 存在しないトークンなのでエラー |
| `colr: red`、`width: 10pxx` | プロパティ名や値の構文が誤りなのでエラー |
| `background: red` | 設定で禁止したプロパティなのでエラー。理由も出る |
| `--space-1: 13px` | `tokens` の外でトークンを上書きしているのでエラー |
| `styles.rot` | 存在しない class なのでエラー |
| `'data-variant': 'dangr'` | CSS にない variant なのでエラー |

## 使い方

TypeScript 7.1 以上と Node.js 22.18 以上が必要。npm にはまだ公開していない。

1. `tsconfig.json` に登録する。`include` に `.module.css` を入れると、どこからも import していない CSS も検査する

   ```json
   {
     "contentMappers": [{ "package": "css-contract" }],
     "include": ["src", "src/**/*.module.css", "css-contract.config.ts"]
   }
   ```

2. 同じ場所に `css-contract.config.ts` を置く（[設定](#設定)）
3. 検査する。content mapper は外部のプログラムなので、TypeScript が `--runExternalCode` を求める

   ```sh
   tsc --noEmit --runExternalCode
   ```

## 設定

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
| --- | --- | --- |
| `tokens` | トークンを定義した CSS。`:root` に普通の変数として書く | Tailwind CSS v4 の `@theme` |
| `theme` | 変数を接頭辞で分け、グループ名を付ける。`multipleOf` はトークン自体の値を縛る | Tailwind CSS の `theme` |
| `properties` | プロパティごとに選べる値を並べる。キーには `*` が使え、完全一致、長いパターンの順に優先する | vanilla-extract の `defineProperties` |
| `syntax` | プロパティ名と値の構文も検査する。既定は `true` | |

## variant

`[data-*]` セレクタから型を作る。

```css
.root {
  background-color: var(--color-bg-action);

  &[data-variant='danger'] {
    background-color: var(--color-bg-danger);
  }
}
```

```tsx
import styles, { type Variants } from './Button.module.css'

type Variant = Variants['root']['data-variant'] // 'danger' | undefined

const Button = ({ variant }: { variant?: Variant }) => (
  <button className={styles.root} data-variant={variant} />
)
```

<img src="assets/example.png" alt="青い保存ボタンと、赤く小さい削除ボタン" width="118">

画像は [examples/button](examples/button) を Vite でビルドした画面。

## 例外

直前のコメントに理由を書くと、その 1 宣言だけ検査しない。理由がなければエラーになる。

```css
/* css-contract-ignore: 外部ウィジェットの余白に合わせる */
padding: 13px;
```

## 制限

- `border: 1px solid #ccc` のような一括指定の中の色は、`*color` では縛れない。`border: { forbid: '...' }` で個別の指定に寄せる
- `localsConvention`、`@value`、Sass、Less には対応していない
- 設定ファイルから import した別のファイルの変更は検知しない
- 使っていない class は検出しない

## 開発

```sh
npm ci
npm test
npm run example:check
npm run example:build
```
