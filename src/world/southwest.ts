import type { Building } from '../data/campus'
import { edges } from '../data/geometry'
import { glazing, doorBank, snow } from './facade'
import { Surface, type WorldKit } from './kit'
import type { Inscriptions } from './inscriptions'

// Photographed faces of P and the western half of K. No rectified dimensions
// are available. Keep the rear repeats separate from the observed front bays.
const frame = 0x3d4a58, pale = 0xe5e5e2, granite = 0xb7babe, slate = 0x71808e
const east = Math.PI / 2

function windowBay(k: WorldKit, u: number, y: number, v: number, w: number, h: number, n: number) {
  k.panel(u, y, v + .045, w, h, 0x273544)
  const step = (w - .14) / n
  for (let i = 0; i < n; i++) {
    const lit = Math.sin(u * 29 + y * 17) > .94
    k.panel(u + (i - (n - 1) / 2) * step, y, v + .096, step - .065, h - .16,
      lit ? 0xffcf88 : i % 3 ? 0x507089 : 0x577891, lit ? Surface.WarmGlass : Surface.Glass)
  }
  k.panel(u, y + h * .24, v + .14, w, .074, frame)
}

function screen(k: WorldKit, u: number, y: number, v: number, width: number) {
  for (const s of [-1, 1]) k.box(u, y + s * 1.79, v, width, .42, 1.25, frame)
  const count = Math.round(width / .79)
  for (let i = 0; i <= count; i++)
    k.box(u + (width - .19) * (i / count - .5), y, v, .128, 3.2, .95, slate, 0, -.27)
  k.box(u, y + 2.05, v, width + .08, .12, 1.36, snow)
}

function eastFront(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z } = b.area
  // Looking west. Positive u runs north towards the gold name and the
  // glazed bike shelter. The continuous slot at ground level opens to the court.
  k.place(x, 0, z, east)
  k.box(-23, 2.23, 26, 38, 4.46, 24, granite, 0, 0, 0, Surface.Granite)
  k.box(24, 2.23, 26, 36, 4.46, 24, granite, 0, 0, 0, Surface.Granite)
  k.box(1, 4.08, 26, 10.1, .76, 24, granite)
  k.box(0, 8.46, 23, 84, 8, 18, pale)
  k.box(0, 16.73, 26, 84, 8.54, 24, pale)
  k.box(0, 4.46, 35.1, 84, .32, 7.4, granite)
  // Elevated open lobby and shaded galleries behind the slatted corner.
  glazing(k, -15, 6.5, 32.06, 48, 3.62, 35, 1, 7, .03, false, .055)
  doorBank(k, -19, 4.58, 32.22, 12, 3.45, 5)
  k.box(-4, 8.55, 35.25, 76, .36, 6.52, frame)
  for (let j = 0; j < 10; j++) {
    const u = -38 + 8*j
    k.box(u, 8.5, 37.32, 1.12, 7.93, 1.22, granite)
    windowBay(k, u, 10.56, 32, 6.64, 2.96, 5)
  }
  k.box(-3, 9.12, 37.57, 77, .88, .18, slate)
  k.box(0,12.37,35.09,84,.35,6.3,granite)
  k.box(0,20.77,38.77,84.2,.36,1.62,frame)
  for (let i = 0; i < 6; i++) k.box(-35+i*6.21,8.31,35,.37,.1,.74,0xffe4be,0,0,0,true)
  // Granite return along the underside, with a separate recessed opening
  // above the two-storey colonnade.
  k.box(33.71,10.44,34.93,4.54,3.69,5.99,pale)
  windowBay(k,33.65,10.7,37.93,2.35,2.7,2)
  k.box(31.34,8.76,38.18,8.3,.82,1.77,granite)
  k.box(31.34,9.22,38.18,8.42,.14,1.84,snow)
  k.box(16.64,8.12,38.87,20.9,.6,1.06,frame)
  for (const u of [-3.72,5.69]) k.box(u,1.91,37.7,.67,3.8,.92,slate)
  for (let j = 0; j < 10; j++) {
    const u = -37.8 + 8.4*j
    for (const y of [14.54, 18.5]) {
      if (j === 2 && y > 17) {
        k.panel(u, y, 38.06, 7.13, 2.98, 0x192633)
        k.panel(u, y - 1.03, 38.16, 7.17, .83, slate)
        continue
      }
      windowBay(k, u - 3.13, y, 38, 1.28, 2.98, 1)
      windowBay(k, u + .98, y + .18, 38, 5.36, 2.46, 4)
      k.panel(u + .98, y - 1.21, 38.12, 5.36, .52, frame)
    }
  }
  screen(k, -22.9, 10.53, 38.97, 38.2)
  screen(k, 30.8, 18.68, 38.81, 22.5)
  // Broad stone flight, continuous side cheeks, and exposed lower passage.
  for (let i = 0; i < 26; i++) {
    const h = (i + 1) * 4.62 / 26
    k.box(-20, h / 2, 47.56 - i * .36, 30, h, .37, i%2 ? 0xbcbfc2 : 0xc4c7c8)
  }
  for (const u of [-35.3,-4.7]) {
    k.beam([u,5.2,38.4],[u,.7,47.8],1.04,granite,.56)
    k.beam([u,5.79,38.4],[u,1.29,47.8],.14,snow,.63)
    k.box(u, 2.82, 38.39, .59, 5.64, 1.02, granite)
    k.box(u, .59, 47.48, .58, 1.22, .59, granite)
  }
  // Right-hand two-storey portico, with returns on the north elevation.
  k.box(21, 6.52, 34.6, 30, 4.12, 5.2, granite, 0, 0, 0, Surface.Granite)
  k.box(39, 8.46, 35.03, 6, 8, 6.06, pale)
  k.box(38.6, 4.87, 38.96, 6.8, 9.74, 2.1, granite, 0, 0, 0, Surface.Granite)
  for (let i = 0; i < 10; i++) {
    for (const y of [2.25, 6.46]) windowBay(k, 7.7 + 2.84*i, y, y < 4 ? 38 : 37.2, 1.79, 3.51, 2)
    k.box(6.2 + i*2.86, 4.26, 38.08, .69, 8.52, 1.94, granite)
  }
  for (let i = 0; i <= 6; i++) k.box(7 + i*3.29, 4.26, 42.37, .85, 8.52, .97, frame)
  k.box(16.9, 8.9, 40.03, 21.5, 1.01, 6.46, slate)
  k.box(16.9, 9.5, 40.03, 21.6, .19, 6.58, snow)
  signs.panel(x + 40.07, 6.22, z - 38.65, 1.96, 6.86, east, ['hongde','弘德楼'])
  // The rough-hewn motto stone and flower bed are in field-assets.ts.
  for (let i = 0; i < 16; i++) {
    const u = -38 + i * 4.6
    if (u > -5 && u < 6) continue
    k.sphere(u, .25, 57.18, .28,.28,.28, slate)
  }
}

export function buildHongde(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z } = b.area
  eastFront(k, signs, b)
  // Interlocking bars follow the stepped void on the board. The parapet
  // wraps the roof without filling the open centre with an opaque lid.
  for (const [u, v, w, d] of [[0,-26,84,24],[-33.5,0,17,28],[33.5,0,17,28],
    [-17,-11,16,6],[-17,11,16,6],[17,-11,16,6],[17,11,16,6]])
    k.box(u, 10.5, v, w, 21, d, pale)
  for (const [u,v,w,d] of [[0,-27.5,89,27],[0,27.5,89,27],[-34.75,0,19.5,28],[34.75,0,19.5,28],
    [-17,-11,16,6],[-17,11,16,6],[17,-11,16,6],[17,11,16,6]]) {
    k.box(u,21.22,v,w,.58,d,frame)
    k.box(u,21.62,v,w,.23,d,snow)
  }
  for (const e of edges(b.hole!, true)) {
    if (e.w < 10) continue
    k.place(e.x, 0, e.z, e.yaw)
    for (let r = e.nx < -.9 && e.w > 17 ? 1 : 0; r < 5; r++)
      windowBay(k, 0, 2.25 + r*4.06, 0, e.w - 2, 2.52, Math.round(e.w / 2.2))
  }
  for (const [dx,dz,yaw,w] of [[0,42,0,76],[0,-42,Math.PI,76],[-38,0,-east,84]]) {
    k.place(x+dx,0,z+dz,yaw)
    const count = Math.round(w/7.7)
    for (let j = 0; j < count; j++) {
      const u = (j + .5 - count/2) * w / count
      for (let r = 0; r < 5; r++) {
        // The southeast return has no wall behind the open gallery.
        if (!(dz > 0 && u > 32 && (r === 1 || r === 2)))
          windowBay(k, u + .86, r * 4.07 + 2.21, 0, 4.95, 2.67, 4)
        windowBay(k, u - 2.74, r * 4.07 + 2.21, 0, 1.0, 2.67, 1)
        if (r < 2) k.box(u - 3.71, 2.15 + r*4.2, .27, .44, 4.18, .75, slate)
      }
    }
    if (dz === 0) {
      k.box(0,7.24,.31,34,1.1,1.13,frame)
      for (let i = -4; i <= 4; i++) k.box(i*4.08,3.38,.34,.59,6.76,.77,slate)
    }
    if (dz > 0) {
      screen(k, 23, 10.53, .6, 32.06)
      for (let i = 0; i < 4; i++) k.box(10 + 7*i, 6.45, -.34, 1.04, 4, 1.16, granite)
    }
    if (dz < 0) {
      screen(k, -32, 18.68, .68, 13.94)
      k.box(-34.62,4.55,.57,6.81,9.1,1.88,granite,0,0,0,Surface.Granite)
      for (let i=0;i<3;i++) windowBay(k,-36.76+i*2.14,4.7,1.52,1.04,7.96,1)
      screen(k, -9.3, 6.34, .62, 21.4)
      // Small independent glazed canopy beside the north roadway.
      for (let i = 0; i <= 10; i++) {
        const u = -29 + i*2.8
        for (const v of [2.1,7.1]) k.box(u,1.56,v,.11,3.12,.11,slate)
        k.box(u,3.14,4.6,.13,.11,5.2,slate)
      }
      k.box(-15,3.24,4.6,28.25,.09,5.25,0x86aebd,0,0,0,Surface.Glass)
      k.box(-15,.39,7.1,28.3,.78,.29,granite)
    }
  }
  k.place()
}

// The museum lettering faces into the recess, on the right when approaching
// from the north. Its taller ground storey sits below four levels of windows.
export function buildQiuzhen(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, minZ } = b.area
  k.place(x, 0, minZ, Math.PI)
  for (const [u,v,w,d] of [
    [-18,-7,32,14],[-18,-49,32,14],[-29,-28,10,28],[-6,-28,8,28],
    [21.5,-7,25,14],[21.5,-49,25,14],[30,-28,8,28],[13,-28,8,28],
    [1.5,-35.5,7,41],
  ]) {
    k.box(u, 11, v, w, 22, d, granite, 0, 0, 0, Surface.Granite)
    k.box(u, 22.1, v, w+.09, .29, d+.12, snow)
  }
  // A glazed bridge and open undercroft separate the two parts of K.
  k.box(3.5, 15.05, -6.3, 11.01, 13.72, 7.4, slate)
  for (const u of [-1.35,8.35]) k.box(u,4.15,-8,.92,8.3,.94,granite)
  glazing(k,3.5,15.44,-2.51,10.92,11.2,9,4,5,.025,false,.055)
  glazing(k,1.5,4.04,-14.94,6.86,7.85,5,2,42,.03,false,.055)
  k.box(7,15,-30.5,4,14,31,granite)
  k.box(7,22.11,-30.5,4.12,.28,31.13,snow)
  for (const [u,w] of [[-17,14],[21.5,9]]) {
    for (let j = 0; j < 5; j++)
      windowBay(k,u,2.72+j*4.17,-42,w-1,2.34,Math.floor(w/1.45))
  }
  k.box(3.5,22.03,-6.3,11.2,.25,7.5,snow)
  // Deep windows in pairs, then the projecting band above the double-height piers.
  for (let i = 0; i < 3; i++) {
    for (const s of [-1,1]) {
      const u = 10.94 + 3.05*i + s*.62
      windowBay(k,u,2.68,0,.94,4.09,1)
      for (let j = 0; j < 4; j++) windowBay(k,u,7.12 + j*4,0,.91,1.94,1)
    }
  }
  for (let i = 0; i < 4; i++) {
    const u = 20.9 + i*3.66
    windowBay(k,u,4.01,0,3,6.67,3)
    k.box(u - 1.7,4.13,.52,.54,8.27,1.13,slate)
    for (const h of [11.89,15.99]) {
      windowBay(k,u,h,0,3.19,2.66,3)
      k.box(u-1.71,h,.46,.44,3.96,1.02,granite)
    }
    windowBay(k,u,19.41,0,2.67,1.59,2)
  }
  for (const h of [10.09,13.95,17.88]) k.box(26.22,h,.44,15.53,1.16,1.13,granite)
  k.box(26.2,8.59,.48,15.52,1.07,1.17,slate)
  k.box(26.2,18.54,.48,15.62,.17,1.24,snow)
  k.box(18.68,9.34,.46,.57,18.63,1.12,slate)
  k.place(x-9,0,minZ,east)
  glazing(k,-10.75,4.13,.064,5.26,8.16,4,2,21,.01,false,.054)
  doorBank(k,-10.43,0,.24,4.32,3.53,2)
  k.box(-6.86,5.68,1.38,11.96,.17,2.85,0x6995a5,0,0,0,Surface.Glass)
  for (let i = 0; i < 9; i++) k.box(-12.54+i*1.4,5.49,1.36,.126,.26,2.9,frame)
  k.box(-6.86,5.58,2.79,12,.15,.12,frame)
  signs.panel(x-8.94,3.24,minZ+4.05,5.7,1,east,['museum','安徽财经大学校史馆'])
  // East lobby and less visible faces use the existing survey footprint.
  k.place(x,0,minZ,Math.PI)
  glazing(k,-14.5,6.87,.06,25.8,13.4,20,3,17,.1,false,.055)
  for (let j = 0; j <= 10; j++) k.box(-27.25+j*2.55,6.82,.69,.64,13.64,.89,slate)
  k.box(-14.5,13.77,.67,26,.66,1.42,slate)
  k.box(-14.5,14.15,.67,26.25,.16,1.54,snow)
  doorBank(k,-14.5,.02,1.21,8.43,3.83,4)
  k.box(-14.5,4.33,1.58,10.5,.32,3.28,slate)
  k.box(-14.5,4.59,1.58,10.67,.21,3.36,snow)
  for (const u of [-19.18,-9.82]) k.box(u,2.12,2.6,.32,4.24,.32,granite)
  k.box(-14.5,5.68,1.22,8.8,1.67,1.37,frame)
  signs.label('求真楼', x+14.5,5.67,minZ-1.96,7.85,Math.PI)
  for (const u of [-15.55,23.7]) {
    k.box(u,23.39,-49,12.8,2.57,10.4,0xd7d8d4)
    k.box(u,24.8,-49,13.04,.29,10.7,snow)
  }
  for (const e of edges(b.ring)) {
    if (e.w < 17) continue
    k.place(e.x,0,e.z,e.yaw)
    for (let j = e.nz < -.95 ? 3 : 0; j < 5; j++) {
      if (e.nz < -.95 && e.x < x) continue
      const n = Math.floor(e.w / 3.35)
      for (let i = 0; i < n; i++)
        windowBay(k,(i+.5-n/2)*e.w/n,2.77+j*4.18,0,2.29,j ? 1.97 : 3.61,2)
    }
  }
  k.place()
}
