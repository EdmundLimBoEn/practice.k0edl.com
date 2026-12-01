import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

function verify(...ids) {
  const root = mkdtempSync(join(tmpdir(), 'verify-tts-'))
  try {
    mkdirSync(join(root, 'scripts'))
    mkdirSync(join(root, 'public/audio/voice'), { recursive: true })
    copyFileSync(new URL('../scripts/verify-tts.mjs', import.meta.url), join(root, 'scripts/verify-tts.mjs'))
    writeFileSync(join(root, 'scripts/qso-scripts.json'), JSON.stringify([{ id: 'known', speakers: {} }]))
    writeFileSync(join(root, 'public/audio/manifest.json'), JSON.stringify({
      clips: [{ id: 'known', files: { m4a: 'known.m4a' } }],
    }))
    writeFileSync(join(root, 'public/audio/voice/known.m4a'), 'fixture')
    const stub = join(root, 'stub.mjs')
    writeFileSync(stub, "globalThis.fetch = async () => { throw Error('Transcription reached') }")
    return spawnSync(process.execPath, ['--import', stub, join(root, 'scripts/verify-tts.mjs'), ...ids], {
      encoding: 'utf8',
      env: { ...process.env, OPENAI_API_KEY: 'test-only' },
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('unknown IDs fail before transcription', () => {
  const result = verify('unknown')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Unknown clip ID\(s\): unknown/)
  assert.doesNotMatch(result.stderr, /Transcription reached/)
})

test('mixed valid and invalid IDs are rejected before transcription', () => {
  const result = verify('known', 'unknown')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Unknown clip ID\(s\): unknown/)
  assert.doesNotMatch(result.stderr, /Transcription reached/)
})

test('known IDs still proceed to transcription', () => {
  const result = verify('known')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Transcription reached/)
  assert.doesNotMatch(result.stderr, /Unknown clip ID/)
})
