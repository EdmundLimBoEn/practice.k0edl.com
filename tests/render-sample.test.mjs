import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const renderer = fileURLToPath(new URL('../scripts/render-sample.mjs', import.meta.url))

test('sample renderer produces a valid MP3 outside the repository', { timeout: 120000 }, () => {
  const cwd = mkdtempSync(join(tmpdir(), 'practice-sample-'))
  try {
    for (const args of [[], ['nested/custom.mp3']]) {
      execFileSync(process.execPath, [renderer, ...args], { cwd, timeout: 55000 })
      const output = join(cwd, args[0] ?? 'in-app-v4.mp3')
      const { streams, format } = JSON.parse(execFileSync('ffprobe', [
        '-v', 'error', '-show_streams', '-show_format', '-of', 'json', output,
      ], { encoding: 'utf8' }))
      assert.equal(streams[0].codec_name, 'mp3')
      assert.equal(streams[0].channels, 1)
      assert.ok(Math.abs(Number(format.duration) - 50) < 0.2)
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
