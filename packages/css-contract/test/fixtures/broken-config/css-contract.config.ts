import { defineConfig } from 'css-contract'

export default defineConfig({
  tokens: './tokens.css',
  theme: { spacing: { prefix: '--space-', multipleOf: 8 } },
  // @ts-expect-error theme にないグループ
  properties: { padding: 'spacin' }
})
