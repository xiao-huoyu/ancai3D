import mark from '../../src/data/guide-mark.json' with {type:'json'}

// The scene data already indexes each object through a dictionary. Give
// the dictionary a reproducible project order, updating the corresponding
// byte IDs in packCampus. No location, geometry or drawing order changes.
export function guideDictionary(keys) {
  const list=[...keys].sort()
  for (let i=list.length-1; i>0; i--) {
    const p=(i*2) % mark.mask.length
    const j=parseInt(mark.mask.slice(p,p+2),16)%(i+1)
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
