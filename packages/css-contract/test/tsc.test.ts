import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const fixtures = path.join(import.meta.dirname, 'fixtures')
const tsc = path.join(import.meta.dirname, '../../../node_modules/typescript/bin/tsc')

/** 本物の tsc を動かし、`ファイル(行,列): エラー` の一覧を返す。 */
function run(directory: string, ...args: string[]): string[] {
  const { stdout } = spawnSync(
    process.execPath,
    [tsc, '--pretty', 'false', '--runExternalCode', '-p', '.', ...args],
    { cwd: directory, encoding: 'utf8' }
  )
  return stdout.split('\n').filter((line) => /^\S/.test(line))
}

const fixture = (name: string) => path.join(fixtures, name)

test('規約に沿った CSS はエラーにならない', () => {
  assert.deepEqual(run(fixture('valid')), [])
})

test('違反は CSS の該当位置に出て、他のファイルの型エラーも隠さない', () => {
  const errors = run(fixture('invalid'))
  const expected = [
    ['a.module.css(2,27)', `'"13px"'`],
    ['a.module.css(3,16)', `Did you mean '"var(--space-1)"'?`],
    ['a.module.css(4,10)', `'"#3b82f6"'`],
    ['a.module.css(5,3)', 'background-color を使う'],
    ['a.module.css(6,3)', `Did you mean '"color"'?`],
    ['a.module.css(7,12)', `CssValue<"display">`],
    ['a.module.css(8,26)', `'"var(--space-9)"'`],
    ['a.module.css(9,3)', 'トークンは tokens に指定した CSS でだけ定義する'],
    ['a.module.css(10,3)', '理由を書く'],
    ['a.module.css(11,11)', `'"7px"'`],
    ['use.ts(3,8)', `Did you mean 'root'?`]
  ] as const
  for (const [position, message] of expected) {
    assert.ok(
      errors.some((line) => line.startsWith(`${position}:`) && line.includes(message)),
      `${position} に「${message}」がありません:\n${errors.join('\n')}`
    )
  }
  assert.equal(errors.length, expected.length)
})

test('設定とトークンの誤りは tsconfig.json に出る', () => {
  const errors = run(fixture('broken-config'))
  assert.equal(errors.length, 2)
  assert.match(errors[0]!, /theme に 'spacin' がありません/)
  assert.match(errors[1]!, /tokens\.css:1 --space-1: 13px は 8px の倍数ではありません/)
})

test('書きかけの CSS は構文エラーとして出る', () => {
  assert.match(run(fixture('syntax-error')).join('\n'), /a\.module\.css\(1,1\).*Unclosed block/)
})

test('トークンを消すと、差分ビルドでも検査し直される', () => {
  const directory = mkdtempSync(path.join(fixtures, 'tmp-'))
  try {
    cpSync(fixture('valid'), directory, { recursive: true })
    const incremental = ['--incremental', '--tsBuildInfoFile', 'cache.tsbuildinfo']
    assert.deepEqual(run(directory, ...incremental), [])
    const tokens = path.join(directory, 'tokens.css')
    writeFileSync(tokens, readFileSync(tokens, 'utf8').replace('--space-2: 1rem;', ''))
    const errors = run(directory, ...incremental)
    assert.equal(errors.length, 1)
    assert.match(errors[0]!, /a\.module\.css\(3,27\).*var\(--space-2\)/)
  } finally {
    rmSync(directory, { recursive: true })
  }
})
