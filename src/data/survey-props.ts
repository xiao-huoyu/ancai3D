import base from '../../data/campus-planting-base.json' with { type: 'json' }
import { island } from './minghu'
import { planting, retainedHabit } from './planting'
import type { Prop, Species } from '../world/layout'

function radius(kind: Species, size: number, crown?: number) {
  if (kind === 'bench') return 1.12
  if (kind === 'lamp') return 0.46
  if (kind === 'globe' || kind === 'greenBall') return (crown ?? size) * 0.5 + 0.16
  if (kind === 'bush' || kind === 'rock') return size * 0.62 + 0.16
  return size * 0.056 + 0.24
}

// Freeze the previous plan, including all props outside the evidence windows.
// Editing a photographed row must never resample a grove or move a streetlight.
export function planCampus(): Prop[] {
  const retired = new Set(planting.flatMap((g) => g.replaces))
  const props: Prop[] = []
  for (const [key, name, x, z, size, yaw, detail] of base as [
    number,
    Species,
    number,
    number,
    number,
    number,
    number,
  ][]) {
    if (retired.has(key)) continue
    const fit = retainedHabit.get(key)
    const kind = fit ? fit[0] : name
    props.push({
      key,
      kind,
      x,
      z,
      size,
      yaw,
      detail: !!detail,
      radius: radius(kind, size),
      source: fit?.[1],
      crown: fit && size * fit[2],
    })
  }
  for (const { id, source, points } of planting) {
    points.forEach(([kind, x, z, size, crown, well, angle], n) => {
      props.push({
        key: id + '/' + (n + 1),
        source,
        kind,
        x,
        z,
        size,
        crown,
        well,
        elevation: source === 'M5' ? island.h : undefined,
        // Rotation varies only the branching within a crown, never its surveyed footprint.
        yaw: angle ?? (x * 0.73 + z * 0.43) % (2 * Math.PI),
        detail: true,
        radius: radius(kind, size, crown),
      })
    })
  }
  return props
}
