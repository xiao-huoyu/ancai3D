import sites from './south-sites.json' with { type: 'json' }
import type models from './south-models.json'

// Local metres in the existing south-gate frame. +u east, +v towards the street.
export const passage = 22.91
export const southSites = sites as [keyof typeof models,number,number,number][]
export const innerLane = [[34.8,-7],[38,-7],[40,-7.17],[42,-7.04],[44,-6.7],[46,-6.28],[48.5,-6.07],[51,-6.13],[54,-6.65],[57,-7.35],[62,-7.8],[67,-7.8]]
export const dividers = [[32.7,3.45,9.1],[46.9,6.14,17.3],[-32.5,4.2,15.7],[-47.9,4.2,14.85]]
export const grove = [[39.34,-11.32,4.85],[42.2,-10.63,5.25],[45.7,-12.13,5.3],[48.6,-10.28,4.75],[52.1,-10.53,4.45],[54.8,-11.05,5.05],[58,-11.54,4.71],[61,-11.97,4.8]]
export const pinLamp = (x:number,z:number)=>Math.abs(x-39)<7 && z>469 && z<520
export const southTrees = (x:number,z:number)=>Math.abs(x-39)>19 && Math.abs(x-39)<27 && z>366 && z<504

// The same slender rectangular barriers also stop camera shortening probes.
export function blocksSouth(x:number,v:number,m:number) {
  if(v>10+m||v< -118-m||Math.abs(x)>85+m)return false
  const u=Math.abs(x)
  if(Math.abs(v)<1.85+m && u<21.66+m) {
    if(u<12.6+m && Math.abs(v)<.71+m)return true
    if(u>=16.64-m || Math.abs(v-.56)<.094+m)return true
  }
  if(u<5.25+m && Math.abs(v-7.16)<.96+m)return true
  if(u>=24.13-m && u<80+m && Math.abs(v-.65)<.55+m)return true
  if(x>21.4-m && Math.abs(x-passage)>1.02-m && x<24.31+m && v>(x<passage?-2.47:-3.54)-m&&v<2.53+m)return true
  if(x<0 && Math.abs(u-24.2)<.054+m&&Math.abs(v-.61)<2+m)return true
  if(dividers.some(([a,z,w])=>Math.abs(v-z)<.075+m&&Math.abs(x-a)<w/2+m))return true
  for(const [k,a,z] of southSites) {
    if(k==='portal'){
      if(Math.abs(x-a)<.462+m&&Math.abs(Math.abs(v-z)-1.803)<.228+m)return true
    } else if(k==='rack'||k==='cycle'){
      if(Math.abs(x-a)<(k==='rack'?1.41:.89)+m&&Math.abs(v-z)<(k==='rack'?.46:.27)+m)return true
    } else if((k==='traffic'||k==='crook'||k==='pathLight')&&Math.hypot(x-a,v-z)<.135+m)return true
  }
  return grove.some(([a,z,w])=>(x-a)**2+(v-z)**2<(.23*w+m)**2)
}
