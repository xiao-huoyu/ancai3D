type Coat = 0 | 1 | 2 | 3

export const districts=['北苑宿舍','南苑宿舍','北苑食堂','南苑食堂']
export const names=['橘色虎斑','灰狸花','黑白奶牛','三花']
export const anchors=['north','south','north-food','south-food']
// World metres. Facing is measured clockwise from +Z. Walks use the last two clearings per area.
// The centre of the safe path is fixed, so sleeping/distant cats don't drift over time.
const layout:[number,number,number,Coat][]=[
  // 北苑宿舍
  [-7.419,-378.375,-0.348,0],
  [90.899,-380.634,0.423,1],
  [197.714,-436.371,-0.202,2],
  [-99.752,-245.657,0.314,3],
  [-22.126,-469.063,-1.2,2],
  [267.345,-235.457,1.344,3],
  // 南苑宿舍
  [244.45,403.95,0.18,3],
  [177.85,440.675,-0.47,2],
  [206.575,403.425,-0.52,1],
  [266.075,439.75,0.395,0],
  [244.825,477.675,1.7,0],
  [209,477.9,-1.25,1],
  // 北苑食堂
  [140.674,-213.396,-0.331,2],
  [88.677,-213.961,0.439,0],
  [68.64,-210.678,0.119,3],
  [153.892,-210.377,-0.471,1],
  [145.743,-208.216,1.819,3],
  [78.632,-209.87,-1.781,0],
  // 南苑食堂
  [234.45,300,-1.08,1],
  [234.046,351.005,-2.005,3],
  [234,362.8,-1.37,0],
  [246.5,298.95,-2.84,2],
  [232.46,356.68,-0.395,1],
  [232.817,307.275,-2.955,2],
]
const count=[0,0,0,0]
const sizes=[1,.95,1.04,.98,1.02,.965]
export const spots=layout.map(([x,z,yaw,coat],id)=>{
  const variant=count[coat]++,area=Math.floor(id/6),slot=id%6
  return {id,x,z,yaw,coat,variant,area,slot,phase:((id+4)*1.61803399%1)*21.3,
    scale:.211*sizes[(variant+coat*2)%6],walk:slot>=4,guard:slot===1||slot===3&&area%2===0,
    name:names[coat],url:'#'+anchors[area]+(slot?'/'+(slot+1):'')}
})
export type Site=typeof spots[number]
export function siteFromHash(hash=location.hash){
  const [,key,part]=/^#(north(?:-food)?|south(?:-food)?)(?:\/([1-6]))?$/.exec(hash)??[]
  const area=anchors.indexOf(key)
  return area>=0?spots[area*6+(Number(part||1)-1)]:undefined
}
export function station(o:Site,distance:number,yaw=o.yaw){
  return [o.x+Math.sin(yaw)*distance,o.z+Math.cos(yaw)*distance] as const
}
