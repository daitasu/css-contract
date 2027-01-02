import { defineConfig } from 'css-contract'

export default defineConfig({
  tokens: './src/tokens.css',

  // Tailwind の theme と同じく、トークンを名前空間で分ける
  theme: {
    spacing: { prefix: '--space-', multipleOf: 8 },
    color: '--color-',
    radius: '--radius-'
  },

  // vanilla-extract の defineProperties と同じく、プロパティごとに選べる値を並べる
  properties: {
    'padding*': { token: 'spacing', allow: ['0'] },
    'margin*': { token: 'spacing', allow: ['0', 'auto'] },
    '*gap': 'spacing',
    '*color': { token: 'color', allow: ['transparent', 'currentColor'] },
    'border*radius': 'radius',
    display: ['none', 'block', 'flex', 'grid', 'inline-flex'],
    background: { forbid: 'background-color を使う' }
  }
})
