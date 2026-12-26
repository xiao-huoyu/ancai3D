import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { inspectAsset } from './mesh.mjs'

// Only called by the production build. Never rewrite original Blender data.
export function markedAssetJson(path) {
  const source = JSON.parse(readFileSync(path, 'utf8'))
  const encode = (s) => {
    const bytes = Buffer.from(s, 'base64')
    inspectAsset(bytes, true)
    return bytes.toString('base64')
  }
  switch (basename(path)) {
    case 'south-models.json':
      for (const v of Object.values(source)) v.levels = v.levels.map(encode)
      break
    case 'field-lod.json':
      for (const k of Object.keys(source)) source[k] = source[k].map(encode)
      break
    case 'field-assets.json':
      for (const k of Object.keys(source)) source[k] = encode(source[k])
      break
    case 'plume.json':
      source.data = encode(source.data)
      break
    default: throw Error('Unrecognized field data')
  }
  return JSON.stringify(source)
}
