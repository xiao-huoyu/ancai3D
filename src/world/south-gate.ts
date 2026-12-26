import { fenceStart, type Gate } from '../data/campus'
import { dividers, innerLane } from '../data/south'
import { snow } from './facade'
import { Surface, type Point, type WorldKit } from './kit'
const ash=0x9c9999,slab=0xb2b0b0,edge=0x7a777a,iron=0x403e43,metal=0x959da1,cap=0x969697
function frame(k: WorldKit, s: number, a: number, b: number, y: number, rise: number, v: number, depth: number, post: number) {
  const height = (u: number) => y + (u - a) * rise / (b - a)
  for (const x of [a + post / 2, b - post / 2]) {
    const h = height(x) - post * 0.83
    k.box(s * x, h / 2, v, post, h, depth - 0.05, slab, 0, 0, 0, Surface.Granite)
  }
  const band = (off: number, h: number, d: number, tint: number) => {
    const at = (u: number, side: number, dy: number): Point => [s * u, height(u) + off + dy, v + side * d]
    for (const side of [-1, 1]) {
      const x = side === 1 ? a : b
      k.quad(at(a, side, 0), at(b, side, 0), at(b, side, h), at(a, side, h), tint)
      k.quad(at(x, 1, 0), at(x, -1, 0), at(x, -1, h), at(x, 1, h), tint)
    }
    const dy = off < 0 ? 0 : h
    k.quad(at(a, -1, dy), at(b, -1, dy), at(b, 1, dy), at(a, 1, dy), off < 0 ? edge : snow)
  }
  band(-post, post, depth / 2, ash)
  band(0, 0.072, depth / 2 + 0.012, snow)
}

function railings(k: WorldKit, s: number, a: number, b: number) {
  const mid = s * (a + b) / 2
  k.box(mid, 0.21, 0.7, b - a, 0.42, 0.332, ash, 0, 0, 0, Surface.Granite)
  k.box(mid, 0.452, 0.7, b - a, 0.074, 0.401, snow)
  for (const y of [0.564, 1.865]) k.box(mid, y, 0.7, b - a, 0.042, 0.052, iron)
  // The upper and lower leaves pinch together around a narrow collar.
  for (let i = 0; i <= 12; i++) {
    const u = mid + (i - 6) * (b - a - 0.783) / 12
    if (i === 6) {
      k.box(u, 1.257, 0.7, 0.069, 1.561, 0.07, iron)
      k.pebble(u, 2.034, 0.7, 0.057, 0.065, 0.057, iron)
      continue
    }
    for (const t of [-1, 1]) {
      const x = u + 0.085 * t
      for (const half of [-1, 1]) {
        const tip = 1.204 + half * 0.745, base = 1.204 + half * 0.097
        k.quad([u - 0.01, tip, 0.7], [u + 0.01, tip, 0.7], [x + 0.01, base, 0.7], [x - 0.01, base, 0.7], iron)
        k.quad([x - 0.01, base, 0.7], [x + 0.01, base, 0.7],
          [u + 0.013, 1.204, 0.7], [u - 0.013, 1.204, 0.7], iron)
      }
    }
    for (const dy of [-0.082, 0.082]) k.panel(u, 1.204 + dy, 0.708, 0.095, 0.028, iron)
    k.panel(u, 1.204, 0.706, 0.025, 0.241, iron)
  }
}

// Gate, slats, booths, lettering, canopy, road lamps and bike stands come from
// the Blender collections in south-models.json. Here only build the long runs
// of the outer fence, changing mitres, kerbs and borders in G01's frame.
export function buildSouthGate(k: WorldKit, g: Gate) {
  for(const s of [-1,1]){
    if(s<0){
      for(const y of [.17,1.438])k.box(-27.116,y,.66,5.76,.061,.059,metal)
      for(let j=0;j<24;j++)k.box(-24.255-j*.241,.825,.66,.042,1.395,.042,metal)
      for(const x of [-21.84,-24.16])k.box(x,.568,.65,.161,1.136,.531,iron)
    }
    for (let i = 0; i < 6; i++) {
      const a=fenceStart(g)+i*4.11
      const h=3.195-.085*Math.min(3,i), rise=i<3?.285:.035
      frame(k,s,a,a+4.096,h,rise,.65,.867,.392)
      k.box(s*(a+2.05),.221,.65,4.08,.442,.896,edge,0,0,0,Surface.Granite)
      k.box(s*(a+2.05),.467,.65,3.411,.065,.947,snow)
      for(let j=0;j<11;j++){
        const x=a+.55+j*.298,H=h-.89+rise*(x-a)/4.096
        k.box(s*x,.495+H*.5,.65,.092,H,.201,0xb3b4b5)
      }
    }
    for(let j=0;j<=5;j++){
      const x=54.9+5*j
      k.box(s*x,1.06,.7,.571,2.12,.606,slab,0,0,0,Surface.Granite)
      k.box(s*x,2.18,.7,.682,.146,.728,edge)
      k.box(s*x,2.294,.7,.722,.091,.77,snow)
      if(j<5)railings(k,s,x,x+5)
    }
    // Kerbs round away from the forecourt towards the cross street.
    for(const u of [26.43,33.21]){
      k.box(s*u,.035,-63.7,.162,.135,114.5,ash)
      k.box(s*u,.11,-63.7,.18,.032,114.5,snow)
    }
    k.box(s*21.55,.057,10.127,.246,.17,19.07,ash)
    k.box(s*21.747,.013,11.27,.123,.024,16.79,0xfaf8eb)
    for(let j=0;j<16;j++){
      const a=(j+.5)*Math.PI/32
      for(const r of [8,8.2])k.box(s*(13.55+r*Math.cos(a)),r===8?.057:.013,19.66+r*Math.sin(a),
        r===8?.246:.123,r===8?.17:.024,r*.1,r===8?ash:0xfaf8eb,0,-s*a)
    }
    // Sloping apex on the inward return behind the first side panel.
    k.box(s*30.29,1.413,-.11,.453,2.826,1.177,slab,0,0,0,Surface.Granite)
    k.box(s*30.29,2.806,-.11,.467,.706,1.197,cap,0,0,-s*.201)
  }
  k.box(0,.057,27.662,27.1,.17,.246,ash)
  for(const [x,z,w] of dividers){
    const count=Math.ceil(w/2.41)
    for(let j=0;j<=count;j++){
      const u=x-w/2+j*w/count
      k.box(u,.51,z,.073,1.02,.072,0xdbe0e6)
      k.box(u,.06,z,.26,.12,.39,iron)
      if(j<count){
        for(const y of [.16,.926])k.box(u+w/count/2,y,z,w/count,.052,.053,0xeef0f0)
        for(let m=1;m<11;m++)k.panel(u+w/count*m/11,.546,z,.041,.756,0xdfe2e8)
      }
    }
  }
  for(let i=1;i<innerLane.length;i++){
    const [a,b]=innerLane[i-1],[x,z]=innerLane[i]
    for(const s of [-1,1])
      k.box((x+a)/2,.035,(b+z)/2+s*.992,Math.hypot(x-a,z-b)+.069,.094,.148,0xc7c4bc,0,-Math.atan2(z-b,x-a))
  }
}
