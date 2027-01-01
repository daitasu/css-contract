import { defineConfig } from 'css-contract'

export default defineConfig({
  tokens: './tokens.css',
  theme: {
    spacing: { prefix: '--space-', multipleOf: 8 },
    color: '--color-'
  },
  properties: {
    'padding*': { token: 'spacing', allow: ['0'] },
    'margin*': { token: 'spacing', allow: ['0', 'auto'] },
    '*color': { token: 'color', allow: ['transparent'] },
    background: { forbid: 'background-color を使う' }
  }
})
