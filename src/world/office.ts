import type { buildings } from '../data/campus'
import model from '../data/office.json'
import { snowFree } from '../data/scenery'
import { Surface, type Point, type WorldKit } from './kit'

export const officeMark = model.snowAUFE

// B209 uses the source face table from Blender. Preserve quad UVs, rather
// than drawing both halves of a window with the same triangular reflection.
// Units in the archive are mm. North is -Z, just as in the campus plan.
export function buildOffice(k: WorldKit, b: (typeof buildings)[number]) {
  if (model.snowAUFE.id !== b.credit.id || model.snowAUFE.projectCredit !== b.credit.projectCredit)
    throw Error('B209 source metadata mismatch')
  k.place(b.area.x, 0, b.area.z)
  const bytes=Uint8Array.from(atob(model.data), c=>c.charCodeAt(0))
  const data=new DataView(bytes.buffer)
  if (bytes.length!==model.faces*28) throw Error('Invalid B209 face table')
  function vertex(offset:number): Point {
    return [data.getInt16(offset,true)*.001, data.getInt16(offset+2,true)*.001, data.getInt16(offset+4,true)*.001]
  }
  for (let off=0;off<bytes.length;off+=28) {
    const kind=bytes[off+3]
    const finish=kind===24?Surface.Matte:kind as Surface
    const rgb=kind===24&&!snowFree?0xf2f6f9:data.getUint32(off,false)>>>8
    const a=vertex(off+4), b=vertex(off+10), c=vertex(off+16), d=vertex(off+22)
    if(c[0]===d[0] && c[1]===d[1] && c[2]===d[2]) k.triangle(a,b,c,rgb,finish)
    else k.quad(a,b,c,d,rgb,finish)
  }
  k.place()
}
