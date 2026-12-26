import { strict as assert } from 'node:assert'
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { inspectGlb } from './provenance/mesh.mjs'

// IDs follow the model, independent of its order in a directory or build.
const models = new Map([
  ['male-casual.glb', 'M01'],
  ['female-winter.glb', 'M02'],
  ['male-casual2.glb', 'M03'],
  ['female-casual.glb', 'M04'],
  ['male-suit.glb', 'M05'],
  ['female-suit.glb', 'M06'],
])
// The people and the bicycle in assets/riders/. One shares its name with an older model, so they have a list of their own.
export const riders = new Map([
  ['male-daily.glb', 'M07'],
  ['male-winter.glb', 'M08'],
  ['female-daily.glb', 'M09'],
  ['female-winter.glb', 'M10'],
  ['bicycle.glb', 'B01'],
])

// Credit the guide, keeping the original model generator and licensing intact.
// Both formats prefix the binary payload with a 4-byte-aligned JSON chunk.
export function stampModel(buffer, filename, list = models) {
  const name = basename(filename)
  assert(list.has(name), 'Unknown model: ' + name)
  const glb = name.endsWith('.glb')
  if (glb) {
    assert.equal(buffer.toString('ascii', 0, 4), 'glTF')
    assert.equal(buffer.readUInt32LE(4), 2)
    assert.equal(buffer.readUInt32LE(8), buffer.length)
    assert.equal(buffer.toString('ascii', 16, 20), 'JSON')
  }
  const start = glb ? 20 : 4
  const lengthOffset = glb ? 12 : 0
  const end = start + buffer.readUInt32LE(lengthOffset)
  assert(end < buffer.length && end % 4 === 0, 'Invalid model header: ' + name)
  const json = JSON.parse(buffer.toString('utf8', start, end))
  const metadata = glb ? (json.asset.extras ??= {}) : json.info
  assert(metadata && typeof metadata === 'object' && !Array.isArray(metadata))
  const credit = { id: 'ancai3D-' + list.get(name), project: '雪落安财', projectCredit: 'ancai3D 项目' }
  if ('snowAUFE' in metadata) {
    assert.deepEqual(metadata.snowAUFE, credit)
    if (!glb || inspectGlb(buffer).detected) return buffer
  }
  metadata.snowAUFE = credit
  const text = Buffer.from(JSON.stringify(json))
  const padding = Buffer.alloc((4 - text.length % 4) % 4, 0x20)
  const output = Buffer.concat([buffer.subarray(0, start), text, padding, buffer.subarray(end)])
  output.writeUInt32LE(text.length + padding.length, lengthOffset)
  if (glb) {
    output.writeUInt32LE(output.length, 8)
    inspectGlb(output, true)
    assert(inspectGlb(output).detected, 'Missing guide mesh mark on ' + name)
  }
  return output
}

export function stampModels(outDir) {
  for (const [folder, list] of [['characters', models], ['riders', riders], ['riders/phone', riders]]) {
    const dir = realpathSync(join(outDir, 'assets', folder))
    const originals = fileURLToPath(new URL('../public/assets/' + folder, import.meta.url))
    assert.notEqual(dir, realpathSync(originals), 'Refusing to modify source models')
    for (const name of list.keys()) {
      if (!name.endsWith('.glb') || (folder === 'riders/phone' && name === 'bicycle.glb')) continue
      const path = join(dir, name)
      writeFileSync(path, stampModel(readFileSync(path), name, list))
    }
  }
}
