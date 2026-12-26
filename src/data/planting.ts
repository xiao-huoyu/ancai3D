// Local metres used by campus.ts (+x east, +z south). Plant positions are approximate.
// All names describe a WINTER MODEL. A photograph of a habit is not a species record.
export type Habit =
  | 'fir'
  | 'pine'
  | 'broadleaf'
  | 'twig'
  | 'bush'
  | 'osmanthus'
  | 'ginkgo'
  | 'columnar'
  | 'orchard'
  | 'globe'
  | 'greenBall'
  | 'fanPalm'
  | 'magnolia'
  | 'peach'
  | 'pear'
  | 'redbud'
  | 'thicket'
  | 'plane'
type SurveyPoint = [
  habit: Habit,
  x: number,
  z: number,
  height: number,
  crown: number,
  square?: number,
  yaw?: number,
]
interface Group {
  id: string
  source: string
  replaces: number[]
  points: SurveyPoint[]
}
const ids = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => i + a)
const groups: Group[] = []
function record(id: string, source: string, replaces: number[], points: SurveyPoint[] = []) {
  groups.push({ id, source, replaces, points })
  return points
}

// Southern approach. Referenced to the nursery strips, path junctions,
// gate wings and road crossings, not to a camera's desired sight lines.
const plaza = record('ceremony-inside', 'S1', [...ids(15, 29), ...ids(79, 93)])
// Ground projections from the northward, southward and downward views.
// The two road centrelines and their verges set the lateral scale. The plaza
// in the panorama is wider in proportion to its length than the mapped one.
// Crown arcs traced in nadir2 / nadir3 and the two northward views. West
// overlaps through the middle. The much larger eastern break at z=423 is
// visible right down to the planting strip. Keep it free of new trunks.
const southRows = [
  [
    [368.1, 7.4, 7.6],
    [376.5, 8.2, 8.3],
    [384.6, 7.6, 7.6],
    [393, 7.1, 7.7],
    [402.2, 8.1, 9.4],
    [411.5, 7.6, 8.6],
    [420.1, 7, 8.5],
    [428.6, 8.8, 9.4],
    [437.7, 7.9, 8.6],
    [444.7, 7.6, 8.1],
    [452.7, 7.3, 7.9],
    [459.5, 6.4, 5.1],
  ],
  [
    [368.5, 7.4, 7],
    [376.2, 7.7, 7.4],
    [384.9, 7.7, 7.4],
    [393.7, 7.2, 6.5],
    [399.8, 7.6, 6.4],
    [405.5, 8.6, 8.6],
    [415.7, 7.4, 7.4],
    [430.2, 8.5, 8.1],
    [437.7, 7.8, 7.6],
    [445, 7.9, 6.6],
    [452.9, 9.1, 8.6],
    [460.2, 8.3, 5.3],
  ],
]
southRows.forEach((row, i) => {
  for (const [z, h, w] of row) plaza.push(['broadleaf', i ? 63.7 : 14.5, z, h, w])
})

// Outer white-flowering and open-crowned trees retain the existing trunk pins
// where the spring panorama only resolves their habit. No petals in the snow.
export const retainedHabit = new Map<number, [Habit, string, number]>()
for (const key of [
  1264, 1612, 1615, 1616, 1617, 1619, 1621, 1622, 1623, 1624, 1627, 1629, 1631, 1633, 1635, 1636, 1637, 1640,
])
  retainedHabit.set(key, ['orchard', 'S1', 0.93])
const south = record(
  'south-wings',
  'S2',
  [...ids(131, 139), ...ids(141, 167), 169, 170, 171, 172, ...ids(174, 182), ...ids(184, 214)],
  [
    // Facing the entrance from the plaza, the *right* row is west. Its
    // crowns merge into the corner. The other row has smaller separate heads.
    ['broadleaf', 14.4, 467.6, 8.5, 7.7],
    ['broadleaf', 14.3, 476.1, 8.7, 6.4],
    ['broadleaf', 13.8, 484.9, 9.2, 6.8],
    ['broadleaf', 14.3, 492, 10.7, 8.6],
    ['broadleaf', 15.7, 498.1, 10.1, 8.2],
    ['broadleaf', 18.8, 501.1, 9.4, 7.6],
    ['broadleaf', 12.6, 501.2, 8.9, 7.7],
    ['osmanthus', 5.4, 496.9, 4.5, 4.3],
    ['broadleaf', 63.8, 466.7, 8.3, 6.3],
    ['broadleaf', 64, 474.7, 7.7, 6.1],
    ['broadleaf', 64.1, 482.8, 7.1, 5.4],
    ['broadleaf', 63.7, 490.9, 8.1, 6.1],
    ['broadleaf', 63.2, 497, 7.5, 5.5],
    ['broadleaf', 60.8, 502.8, 7.8, 6.4],
    ['broadleaf', 65.2, 502.5, 6.7, 5.9],
    // 0273 f145: the brick path continues into the curve, with shrubs set back.
    ['osmanthus', 77.4, 502.7, 4.8, 4.1],
    ['orchard', 1.8, 467.3, 6.8, 6.8],
    ['orchard', 1.9, 476.8, 7.4, 6.9],
    ['orchard', 1.9, 486.6, 7.3, 7.2],
    ['orchard', 2.2, 495.9, 7.9, 7.1],
    ['orchard', 76.4, 466.7, 7.6, 7.3],
    ['orchard', 76.3, 476.5, 7.3, 7.1],
    ['orchard', 76.2, 486.1, 7.1, 6.9],
    ['orchard', 76.5, 495.7, 7.4, 6.6],
    ['twig', -5.7, 468.2, 11, 8],
    ['pine', -6.3, 478.2, 10, 5.7],
    ['broadleaf', -4.4, 489.7, 8.8, 8.2],
    ['broadleaf', -5.4, 499.2, 9.7, 8.6],
    ['pine', 84.4, 467.5, 10.4, 5.9],
    ['twig', 83.2, 479.6, 11.2, 8.5],
    ['broadleaf', 82.7, 490.4, 10.1, 8.6],
    ['broadleaf', 84.1, 496.25, 9.2, 8.2],
  ],
)
// The planted median is across the forecourt, behind the entrance camera.
for (const x of [28.8, 31.5, 34.2, 36.9, 39.6, 42.3, 45, 47.7, 50.4])
  south.push(['globe', x, 543.4, 1.62, 2.55])

const mingde = record(
  'mingde-front',
  'S3',
  [...ids(0, 14), ...ids(63, 78), 773, 774, 775, 776, 777, 780, 781, 782, 783, 784, 785, 2901],
  [
    ['broadleaf', 2, 330.4, 9.5, 8.5],
    ['broadleaf', 8.7, 326.8, 9, 8.3],
    ['broadleaf', 7.8, 338.3, 8.8, 8.1],
    ['osmanthus', -4.6, 339.2, 4.5, 4.8],
    ['osmanthus', 16.2, 341.1, 4.1, 4.4],
    ['osmanthus', 61.9, 340.7, 4.4, 4.5],
    ['osmanthus', 82.3, 339.7, 4.7, 4.9],
    ['broadleaf', 69.5, 327, 9.7, 8.6],
    ['broadleaf', 69.8, 337, 9.4, 8.6],
    ['broadleaf', 76.8, 333.3, 9.2, 8.2],
    ['orchard', 15.2, 329.3, 6, 5.3],
    ['orchard', 62.8, 329.2, 6.3, 5.6],
  ],
)
for (const [x, h] of [
  [26.7, 1],
  [51.2, 1.07],
]) {
  for (const [z, s, w] of [
    [325, 5.2, 5.1],
    [331, 5.8, 5.5],
    [337, 6.1, 5.7],
    [343, 5.5, 5.4],
  ])
    mingde.push(['broadleaf', x, z, s * h, w])
}

// West gate. Depth from the gallery photograph, anchored to the two sets of
// columns. Inner evergreens sit behind the open-crowned street trees.
const west = record('west-approach', 'W1', [...ids(374, 389), ...ids(429, 448)])
for (const side of [-1, 1]) {
  for (const [offset, height, width] of [
    [23.9, 9.1, 7.6],
    [35.3, 8.8, 7.2],
    [47.1, 8.9, 7.4],
    [58.7, 8.4, 7.2],
    [70.3, 8.8, 7.6],
    [82.1, 8.6, 7.4],
    [93.7, 8.5, 7.1],
    [105.3, 8.6, 7.3],
    [116.9, 9, 7.6],
    [128.5, 8.8, 7.5],
  ])
    west.push(['broadleaf', -317 + offset, 44.8 + side * 10.85, height, width, 5.3])
  for (const [offset, height] of [
    [13.6, 7.4],
    [24, 7.9],
    [35.7, 8.4],
    [47.4, 8.9],
    [59, 8.4],
    [70.6, 8],
    [82.3, 8.2],
    [93.9, 8.7],
    [105.5, 8],
    [117.1, 8.2],
    [128.7, 8.3],
  ])
    west.push(['ginkgo', -317 + offset, 44.8 + side * 16.9, height, 0.5 * height, 2.05])
  for (const [offset, u, h] of [
    [10.7, 8.85, 4.17],
    [12.9, 9.7, 4.56],
    [11.4, 11.8, 4.22],
    [13.4, 12.78, 4.14],
  ])
    west.push(['fanPalm', -317 + offset, 44.8 + side * u, h, 2.77])
}

for (const z of [39.1, 41.9, 44.7, 47.5, 50.3]) west.push(['greenBall', -158.6, z, 1.45, 2.65])
// Library approach. Inner trees are centred on separate large square wells.
// A second row follows the outer pavement, with low clipped planting in between.
const court = record('library-west', 'L1', [...ids(390, 413), ...ids(449, 472)])
for (const s of [-1, 1]) {
  for (const [x, h, w] of [
    [-150, 6.9, 5.4],
    [-138, 7.6, 6.2],
    [-126, 7.9, 6.5],
    [-114, 7.2, 5.7],
    [-102, 7.7, 6.4],
    [-90, 7.8, 6.4],
    [-78, 7.3, 6.1],
    [-66, 7.8, 6.4],
    [-54, 7.4, 6.2],
    [-42, 7.3, 5.8],
    [-30, 7.5, 6.1],
  ])
    court.push(['broadleaf', x, 44.7 + s * 19.8, h, w, 5.3])
  for (const x of [
    -155.5, -149.6, -143.7, -137.8, -131.9, -126, -120.1, -114.2, -108.3, -102.4, -96.5, -90.6, -84.7, -78.8,
    -72.9, -67, -61.1, -55.2, -49.3, -43.4, -37.5, -31.6, -25.7, -19.8,
  ])
    court.push(['orchard', x, 44.7 + s * 27.65, 4.7, 4.3, 2.5])
}

// The first three wells on each bank can be counted. The screen-right
// outer bay contains a dense low crown, unlike the two slender trees to the east.
record(
  'north-landing',
  'M1',
  [...ids(54, 62), ...ids(121, 130)],
  [
    ['broadleaf', 27.6, 157.1, 6.4, 5.8, 3.2],
    ['broadleaf', 22.4, 155.8, 7, 6.1, 3.2],
    ['osmanthus', 16.7, 154.1, 4.1, 4.6, 4.6],
    ['ginkgo', 52.4, 157.1, 6.4, 4.2, 2.65],
    ['ginkgo', 57.6, 155.8, 6.9, 4.6, 2.65],
    ['broadleaf', 63.3, 154.1, 7.4, 6.5, 4.6],
  ],
)
const grove = record('south-landing', 'M2', [...ids(30, 53), ...ids(94, 120)])
for (const s of [-1, 1]) {
  // The continuous aisle at the back of the first block is visible on both sides.
  for (const u of [14.6, 17.6, 20.6, 23.6, 26.6, 29.6, 32.6]) {
    for (const [z, h] of [
      [239.5, 13.6],
      [242.7, 14],
      [245.9, 13.5],
      [249.1, 14.1],
    ])
      grove.push(['columnar', 40 + s * u, z, h, 4.1])
  }
}

// Buildings around the library. Individual crowns were read against facade
// corners and path junctions. Shallow angles make these area estimates, not
// a measured inventory. Existing pins outside the visible rows remain as-is.
record(
  'shensi-front',
  'N1',
  [...ids(788, 793), ...ids(796, 801)],
  [
    ['globe', -132, -22.9, 1.8, 2.1],
    ['globe', -126.7, -22.9, 1.5, 1.9],
    ['globe', -122.8, -22.9, 1.7, 2],
    ['globe', -119.4, -22.9, 1.7, 2.1],
    ['globe', -115.8, -22.9, 1.6, 1.9],
    ['globe', -108.3, -22.9, 1.45, 1.8],
    ['globe', -97.6, -22.7, 1.8, 2.2],
    ['globe', -94.2, -22.8, 2, 2.3],
    ['globe', -115.2, -17.7, 1.38, 1.78],
    ['globe', -116.6, -14.5, 1.54, 1.62],
    ['globe', -117.1, -11.4, 1.48, 1.64],
    ['globe', -117.7, -8.3, 1.41, 1.7],
  ],
)
record(
  'shensi-boya',
  'N1',
  [],
  [
    ['osmanthus', -101, -14, 5.1, 5.9],
    ['osmanthus', -93, -12, 5, 5.9],
    ['osmanthus', -82, -20.8, 5.3, 6.1],
    ['osmanthus', -101.5, -1, 4.9, 5.8],
    ['broadleaf', -75.3, -25.2, 7.4, 6.8],
    ['broadleaf', -65, -22.5, 7.3, 6.5],
    ['osmanthus', -54.1, -35.4, 5.4, 6.2],
    ['broadleaf', -47, -42.1, 7.1, 6.7],
    ['broadleaf', -69, -4.5, 6.7, 6.4],
    ['osmanthus', -54.3, -13.6, 5.7, 5.6],
    ['osmanthus', -40.4, -23.1, 5.5, 5.4],
    ['osmanthus', -31, -38, 4.6, 5.3],
    ['osmanthus', -10.3, -47.3, 4.8, 5.2],
    ['osmanthus', 4.5, -50.1, 4.6, 5.2],
    ['twig', -49.7, -14.6, 10.2, 7.4],
    ['twig', -34.1, -15.8, 10.1, 7.9],
    ['twig', -18.1, -18, 10.9, 8.6],
    ['twig', -60.2, -24.2, 9, 7.5],
    ['twig', -47.1, -30.5, 9.6, 7.4],
    ['twig', -32.3, -31.5, 10.2, 8.3],
    ['twig', -2, -61.5, 10, 7.9],
    ['twig', -6.1, -83.6, 9, 7.3],
    ['twig', 8.6, -90.3, 9.2, 8.1],
    ['twig', -27, -87.3, 10, 8.1],
    ['twig', -21.4, -78.9, 8.8, 7],
    ['twig', -15.8, -68.2, 8.9, 7.2],
    ['twig', -28.6, -57.2, 8.7, 7.9],
    ['twig', -67.1, -61.7, 8.9, 7.6],
    ['twig', -74.3, -56, 9.4, 7.4],
    ['pine', -79.4, -64, 10.1, 5],
    ['fir', -75.2, -70.2, 10.6, 5.9],
    ['fir', -67, -74, 9.8, 5.5],
    ['pine', -56, -79.1, 9.4, 5],
    ['pine', -48, -82.2, 9.8, 4.8],
    ['pine', -76.9, -44.7, 7.7, 4],
    ['fir', -83.5, -54.8, 8.3, 4.8],
    ['fir', -48, -70.4, 8.2, 4.7],
    ['twig', -113.1, -74.1, 8, 6.8],
    ['orchard', -116.5, -93.2, 5.8, 5.2],
    ['orchard', -107.1, -93.4, 6.1, 5.8],
    ['orchard', -100.2, -100.7, 6.7, 5.8],
    ['orchard', -92.6, -101.1, 6.4, 5.9],
  ],
)
// Burgundy clipped bed edged in pale stone, a centre tree and four satellite balls.
export const artCircle = { x: 106.6, z: -10.2, r: 9.3 }
const art = record(
  'art-court',
  'N2',
  [488, 489, 490, 491, 494, 495, 496, 497],
  [
    ['broadleaf', artCircle.x, artCircle.z, 5.4, 4.9],
    ['broadleaf', 143.1, -16.9, 7, 6.8],
    ['broadleaf', 147.7, -12.1, 6.7, 6.2],
    ['broadleaf', 141.3, -11.3, 7.5, 6.8],
    ['broadleaf', 150, -17.6, 6.9, 6.1],
    ['broadleaf', 126.3, -35.4, 6.9, 6.5],
    ['broadleaf', 127.2, -42.2, 7.8, 7],
    ['osmanthus', 116.5, -39.1, 4.6, 5.4],
    ['osmanthus', 112.2, -41, 3.7, 4.4],
    ['osmanthus', 95.5, -73, 5.1, 5.8],
    ['osmanthus', 103.9, -74, 4.8, 5.6],
    ['twig', 100.4, -47.6, 7.7, 6.2],
    ['twig', 76.7, -87.2, 10.1, 8.4],
    ['twig', 72.7, -103.3, 9.4, 7.5],
    ['twig', 84.6, -109.3, 9.2, 7.4],
    ['broadleaf', 79.5, -97.6, 8.6, 7.1],
    ['broadleaf', 92.4, -94.3, 8.5, 7.1],
    ['broadleaf', 103.6, -96.7, 8.2, 7.4],
    ['broadleaf', 115.7, -94.4, 8, 7.6],
    ['orchard', 110.2, -84.6, 6.6, 6],
    ['orchard', 119.3, -79.3, 6.3, 5.5],
    ['osmanthus', 68.8, -47.7, 5.1, 5.3],
    ['osmanthus', 85.2, -36.9, 4.9, 5.8],
    ['broadleaf', 87.5, -20.3, 7.1, 6.4],
    ['orchard', 82.5, -9.1, 6.4, 5.7],
    ['twig', 89.9, -1.9, 10.6, 7],
    ['twig', 98.3, 4.5, 10.1, 7.8],
    ['broadleaf', 106.8, 2.4, 7.4, 6.3],
    ['twig', 115.8, 3.9, 9.5, 7.3],
    ['twig', 123.7, 15.2, 10.5, 8.5],
    ['osmanthus', 131.9, 5.3, 4.5, 5.4],
    ['broadleaf', 142.8, 9, 6.5, 6.7],
    ['broadleaf', 152.3, 8.1, 7, 6.5],
    ['broadleaf', 168.1, 6.3, 8.6, 7.7],
    ['pine', 176.9, 13.4, 9.7, 5],
    ['fir', 185.3, 17.2, 10, 5.1],
    ['broadleaf', 188.3, 24.3, 7.8, 6.9],
    ['broadleaf', 194, 29.4, 7.6, 6.8],
    ['broadleaf', 200.2, 31.5, 6.9, 6.4],
  ],
)
for (const [u, v] of [
  [-4.3, 0],
  [0, -4.3],
  [4.3, 0],
  [0, 4.3],
])
  art.push(['greenBall', artCircle.x + u, artCircle.z + v, 1.83, 2.5])

// Court edges and the breaks between the banks of courts can be followed in
// the aerial view. Stations in overlapping crowns are estimates along the fence.
const courts = record('basketball-edge', 'E1', [], [])
for (const x of [228, 235, 242, 249, 256, 263, 270, 277, 284, 291, 298, 305, 312, 319])
  courts.push(['broadleaf', x, -143.9, 7.5, 6.9])
for (const x of [243, 250, 257, 264, 271, 278, 285, 292, 299, 306, 313, 320, 327, 334])
  courts.push(['broadleaf', x, 14.4, 7.8, 7.1])
for (const z of [-138, -130, -122, -114, -106, -98, -90, -82, -74, -66]) {
  courts.push(['broadleaf', 220.7, z, 8.6, 7.6], ['broadleaf', 320.6, z, 7.9, 7.3])
}
for (const z of [-57, -49, -41, -33, -25, -17, -9, -1, 7]) {
  courts.push(['broadleaf', 336.1, z, 8.1, 7.2])
}
for (const key of [
  1352, 1354, 1357, 1359, 1364, 1366, 1371, 1374, 1377, 1379, 1382, 1384, 1386, 1388, 2809, 2822, 2908, 2932,
])
  retainedHabit.set(key, ['broadleaf', 'E1', 0.89])

// South of the west axis. The panorama's magnolia and waterside-peach
// markers are anchored by the teaching block and the narrow end of Minghu.
// Keep the photographed bush at its original centre. The other balls align
// with it. Do not move the neighbouring pines on the strength of this view.
retainedHabit.set(2773, ['globe', 'L2', 1.57])
record(
  'guangxue-face',
  'L2',
  [],
  [
    // The close panorama resolves the red row on the lake-facing (east)
    // walk, with a gap for the entry and a hedge returning around the corner.
    ['globe', -79.7, 154.6, 1.5, 1.95],
    ['globe', -79.7, 151.9, 1.3, 1.86],
    ['globe', -79.7, 147.2, 1.6, 2.1],
    ['globe', -79.8, 140.3, 1.45, 2.03],
    ['globe', -79.8, 137.8, 1.4, 2],
    ['globe', -79.8, 135.5, 1.5, 1.87],
    ['globe', -79.9, 132.9, 1.4, 2],
    ['globe', -80.1, 130.5, 1.4, 2.1],
    ['globe', -79.8, 128, 1.5, 2.1],
    ['broadleaf', -89.7, 123.9, 7.8, 7.3],
    ['broadleaf', -84.3, 125.2, 7.5, 7],
    ['broadleaf', -80.2, 118.4, 8.2, 7.8],
    ['broadleaf', -73.7, 121.1, 8.5, 7.5],
    ['broadleaf', -72.2, 139.1, 7.6, 7.1],
    ['broadleaf', -94.2, 112.7, 8.7, 7.9],
    ['twig', -84.5, 151.7, 8.8, 5.6],
    ['twig', -84.4, 147.8, 8.4, 5.9],
    ['twig', -84, 139.4, 9.1, 6.2],
    ['twig', -83.9, 132.7, 8.8, 6],
  ],
)
record(
  'guangxue-magnolia',
  'F1',
  [],
  [
    ['magnolia', -154.8, 166.9, 6.1, 5.4],
    ['magnolia', -149.3, 172.8, 6.8, 6.3],
    ['magnolia', -145.4, 178.8, 6.4, 6],
    ['magnolia', -153, 179.2, 6.7, 5.9],
    ['magnolia', -147.8, 185.1, 6.2, 5.8],
    ['magnolia', -142, 189.3, 6.7, 6],
    ['broadleaf', -154.8, 188.2, 8.6, 8.1],
    ['broadleaf', -155.2, 196, 9.2, 8.2],
    ['twig', -142.6, 183.8, 10.3, 7.9],
    ['twig', -136, 180.8, 10.7, 8.2],
  ],
)
record(
  'waterside-peach',
  'F2',
  [],
  [
    ['peach', -69.6, 172.2, 5.7, 5.7],
    ['peach', -66.7, 177.8, 5.6, 5.3],
    ['peach', -60.7, 173.2, 5.4, 5.6],
    ['peach', -56.4, 169.1, 5.8, 6.2],
    ['globe', -70.5, 182.2, 1.46, 2.1],
    ['globe', -72.8, 180.7, 1.6, 2.3],
    ['broadleaf', -80.6, 163.6, 8.1, 7.6],
    ['broadleaf', -87.9, 165.3, 8.5, 7.3],
  ],
)

// In the zoomed bank view there is another, shorter block beyond a grass
// aisle and separate deciduous trees by the two protruding walks.
const second = record('rear-landing', 'M2', [], [])
for (const sign of [-1, 1]) {
  for (const u of [35.2, 38.5, 41.8, 45.1]) {
    for (const [z, h] of [
      [251.8, 12.9],
      [255, 13.6],
      [258.2, 13.2],
    ])
      second.push(['columnar', 40 + sign * u, z, h, 3.75])
  }
  second.push(['orchard', 40 + sign * 12.8, 234.4, 6.9, 5.3])
  second.push(
    ['greenBall', 39 + sign * 12.8, 275.7, 1.57, 2.13],
    ['greenBall', 39 + sign * 12.8, 279.1, 1.62, 2.13],
  )
}
record(
  'duxing-mingde',
  'M4',
  [],
  [
    ['broadleaf', 91.6, 246.6, 8.1, 7.2],
    ['broadleaf', 97.2, 249.8, 7.9, 7.2],
    ['broadleaf', 103, 247.1, 8.7, 8.1],
    ['broadleaf', 106.7, 241.3, 8.1, 7.5],
    ['osmanthus', 96.4, 238.6, 5.3, 6.1],
    ['broadleaf', 124.9, 227.3, 9.1, 8.4],
    ['broadleaf', 132.2, 230.8, 8.6, 8.1],
    ['broadleaf', 134, 218.2, 8.2, 7.2],
    ['broadleaf', 130.2, 242.5, 8.9, 8],
    ['broadleaf', 122.1, 249.4, 8.1, 7.5],
    ['broadleaf', 114.2, 255.7, 8.3, 7.8],
    ['broadleaf', 112.2, 248.9, 7.6, 6.8],
    ['broadleaf', 105.8, 253.1, 7.8, 7.1],
    ['orchard', 119.5, 233.5, 5.2, 5.1],
    ['broadleaf', -7.9, 240.5, 8.2, 7.4],
    ['broadleaf', -13.7, 246.7, 8.6, 7.6],
    ['broadleaf', -6.9, 248.4, 9, 7.7],
    ['broadleaf', -19, 251, 8.3, 7.9],
    ['broadleaf', -15.8, 272.4, 9.1, 8.5],
  ],
)

retainedHabit.set(1982, ['broadleaf', 'M4', 0.9])
// Island on the west arm. Register to the footbridge landing and island
// outline, keeping the existing willow anchors. The curved red edge of the
// circular well could be a bench, so it is not counted as additional shrubs.
export const islandWell = { x: -25.32, z: 203.63, r: 3.26 }
record(
  'island',
  'M5',
  [],
  [
    ['twig', islandWell.x, islandWell.z, 9.27, 9.3],
    ['broadleaf', -28.9, 195.3, 5.37, 4.9],
    ['broadleaf', -26.12, 197.58, 4.97, 4.7],
    ['broadleaf', -31.3, 196.68, 4.81, 4.16],
    ['osmanthus', -18.84, 187.6, 4.44, 4.15],
    ['orchard', -21.62, 185.22, 5.28, 4.6],
  ],
)
// The two internal paths separate the blue court banks in the eastern aerial.
const courtPaths = record('court-crosswalks', 'E1', [], [])
for (const x of [229, 235.8, 242.6, 249.4, 256.2, 263, 269.8, 276.6, 283.4, 290.2, 297, 303.8, 310.6])
  courtPaths.push(['broadleaf', x, -102.4 + (x - 229) * 0.005, 5.3, 4.5, 1.44])
for (const x of [242.6, 249.4, 256.2, 263, 269.8, 276.6, 283.4, 290.2, 297, 303.8, 310.6, 317.4])
  courtPaths.push(['broadleaf', x, -62.73 + (x - 242.6) * 0.008, 6.2, 5.6, 1.48])
// Existing trunks on the west verge align with the pale, pruned road row.
for (const key of [1309, 1312, 1320, 1323, 1326, 1328, 1332, 1335, 1338, 1345, 1346, 1349, 2530, 2532, 2534])
  retainedHabit.set(key, ['orchard', 'E2', 0.75])

// The median has three curved red and pale segments among the green, and an
// open apron. Register its centre to the existing four-way road junction.
// Picked plant stations follow the two separate verges in the reference view.
// At the track the measured z stations are retained. The two narrow rows are
// fitted between the model's west bleachers and the running lane.
export const trafficCircle = { x: 231.2165764, z: 80.48436, r: 9.12 }
const sport = record(
  'track-west',
  'E2',
  [1340, 1342, 1343, 1348, 1350, 2538, 2540, 2541],
  [
    ['orchard', 221.4, 98.8, 7.1, 5.2, 1.62],
    ['orchard', 222.1, 105.2, 7.3, 5.8, 1.61],
    ['orchard', 222.4, 57.6, 6.8, 5.2, 1.59],
    ['orchard', 220.2, 27.7, 7.6, 6.4, 1.6],
    ['orchard', 203.8, 70.1, 6.2, 5.2, 1.55],
    ['orchard', 188.5, 69.7, 6.4, 5.1, 1.57],
    ['orchard', 242.3, 60.5, 7.1, 5.4],
    ['orchard', 245.9, 64.6, 7.4, 5.2],
    ['orchard', 252.4, 71.2, 6.8, 5.5],
    ['orchard', 254.1, 90.4, 7.2, 5.1],
    ['orchard', 248, 96.8, 6.9, 5.6],
    ['orchard', 245, 101.3, 7.1, 5.3],
  ],
)
for (const [x, z] of [
  [235.4, 28.2],
  [236.4, 32.3],
  [236.4, 39.9],
  [237.5, 45.3],
  [238.6, 51.9],
  [238.6, 57.4],
  [237.35, 107.8],
  [237.26, 113.7],
  [236.86, 120],
  [236.84, 126.2],
  [236.7, 131.3],
  [236.45, 137.5],
  [236.2, 145.9],
  [236.1, 152.7],
  [236.1, 158.7],
  [236.1, 164.8],
  [235.7, 171.3],
  [234.7, 176.4],
  [234.9, 182.5],
  [233.7, 188.7],
  [232.8, 193.7],
  [232.7, 199.4],
]) {
  sport.push(['orchard', x, z, 7.2 + 0.44 * Math.cos(z), 5.38 + 0.48 * Math.cos(z * 0.53)])
}
// Uneven pairs and gaps at the two stairs. Count separated dark crowns
// only. Heights and diameters refer to the visible clipped volume.
for (const [x, z] of [
  [236.1, 16.7],
  [237, 18.9],
  [236.6, 22.1],
  [236.9, 25.3],
  [238.02, 31.9],
  [237.9, 34.2],
  [237.8, 37.5],
  [238.1, 41.8],
  [238.6, 44.1],
  [238.2, 46.8],
  [239.9, 48.7],
  [239.6, 53.8],
  [239.9, 55.8],
  [240.3, 59.5],
  [242.3, 63.1],
  [244.6, 66.4],
  [246.6, 94.8],
  [245.8, 97.8],
  [243, 100.1],
  [241, 102.6],
  [239.7, 106.3],
  [239.25, 108.1],
  [239.1, 110.5],
  [239.05, 112.7],
  [238.7, 116.1],
  [238.6, 118.6],
  [238.45, 122.9],
  [238.42, 125.3],
  [238.3, 129.4],
  [238.34, 131.8],
  [238.23, 135.1],
  [237.97, 148.4],
  [237.9, 150.7],
  [237.83, 155.3],
  [237.7, 157.1],
  [237.7, 161.5],
  [237.7, 163.9],
  [237.25, 168.2],
  [237.3, 170.7],
  [236.65, 173.6],
  [236.58, 175.2],
  [235.5, 180],
  [236.23, 181.6],
  [235.7, 185.9],
  [235.2, 187.7],
  [234.8, 191],
  [235.5, 193.6],
  [235.1, 196.9],
  [234.5, 199.1],
])
  sport.push(['greenBall', x, z, 1.2 + 0.076 * Math.sin(z), 1.55 + 0.089 * Math.sin(z)])

// The courtyard exit and the two clipped edges are shown from the 求真
// stone. Its real footprint is offset from the model's schematic block.
// These local distances are relative to the open end of the U, not GPS.
record(
  'office-court',
  'Q1',
  [],
  [
    ['broadleaf', -218.4, 135.8, 9.6, 9.2],
    ['broadleaf', -209.2, 135.4, 9.2, 8.7],
    ['broadleaf', -200.7, 135.6, 8.9, 8.4],
    ['broadleaf', -192.2, 135.9, 8.3, 7.7],
    ['globe', -216.3, 138.1, 1.5, 2.24],
    ['globe', -209.7, 138.3, 1.61, 2.31],
    ['globe', -201.4, 138, 1.43, 2.14],
    ['globe', -194.2, 138.4, 1.45, 2.1],
    ['broadleaf', -219.2, 155.7, 8.5, 9.2],
    ['broadleaf', -212.8, 155.2, 8.13, 8.81],
    ['orchard', -206.4, 154.6, 6.48, 6.7],
    ['orchard', -198.2, 154.9, 6.15, 6.51],
    ['broadleaf', -191.3, 156.3, 8.32, 8.35],
  ],
)
// South canteen and the triangular paved junction in front of the dormitories.
// Pale open crowns on both sides of the walking path. Preserve the original
// trunk locations along the dorm fronts where the canopies occlude each other.
for (const key of [
  1494, 1499, 1505, 1507, 1508, 1510, 1513, 1514, 1515, 1516, 1519, 1521, 1522, 1524, 1526, 1528, 1530, 1535,
  1536, 1544, 1545, 1547, 1548, 1549,
])
  retainedHabit.set(key, ['orchard', 'S4', 0.73])
const dining = record('south-dining', 'S4', [], [])
for (const [x, z] of [
  [236.3, 307],
  [236.3, 314],
  [236.2, 321],
  [236.2, 328],
  [236.2, 335],
  [236.1, 342],
  [236.1, 349],
  [223.4, 311.8],
  [222, 320.2],
  [218.5, 328.3],
  [214.2, 336.2],
  [209.3, 342.6],
  [203.4, 348.4],
  [197.1, 353.5],
]) {
  dining.push(['orchard', x, z, 7.2, 5.9, 1.77])
}
dining.push(
  ['pine', 177.5, 306.6, 9.1, 4.9],
  ['pine', 182.4, 310.1, 9.5, 5.1],
  ['fir', 187.3, 311.4, 9.1, 5],
  ['pine', 193.1, 310.3, 9.2, 5.2],
  ['twig', 194, 294.2, 10.1, 7.6],
  ['twig', 202.4, 296.3, 10, 7.6],
  ['twig', 197.2, 301.4, 8.8, 7.1],
  ['twig', 205.5, 303.1, 9.6, 7.3],
  ['greenBall', 178.9, 295.1, 1.4, 2.1],
)
// Two separate round bushes by the zebra crossing in front of North Canteen.
record(
  'north-dining',
  'N3',
  [],
  [
    ['greenBall', 69.7, -206, 2.1, 2.54],
    ['greenBall', 91.9, -206.2, 2, 2.69],
  ],
)

// "梨花" is the name of the ground panorama. The overhead view resolves
// the diagonal path, tall evergreen row and four burgundy balls separately.
record(
  'pear-bank',
  'F3',
  [],
  [
    ['pear', 162.6, 97.3, 4.9, 4.7],
    ['pear', 161.8, 100, 5.1, 4.6],
    ['pear', 164.5, 103.6, 5.3, 4.9],
    ['pear', 159.3, 104.1, 4.8, 4.5],
    ['pear', 156.1, 105.9, 5.1, 4.8],
    ['pear', 152.6, 109.4, 4.7, 4.2],
    ['pear', 153.4, 115.3, 4.8, 4.6],
    ['pear', 154.1, 120.2, 5.4, 5.1],
    ['pear', 156.8, 119.2, 5.2, 4.9],
    ['pear', 157.1, 122.7, 4.9, 4.3],
    ['pear', 166.2, 115.3, 4.8, 4.7],
    ['pear', 168.8, 118, 4.9, 4.9],
    ['broadleaf', 196.8, 98.4, 8, 7.9],
    ['broadleaf', 190.1, 98, 8.4, 7.8],
    ['broadleaf', 181.4, 97.3, 8.9, 8.3],
    ['osmanthus', 171.8, 92.7, 5.3, 5.7],
    ['broadleaf', 188.7, 116.1, 8.7, 8.3],
    ['broadleaf', 183.2, 115.9, 9.1, 8.5],
    ['broadleaf', 171.5, 112.8, 9.5, 8.7],
    ['broadleaf', 163.7, 111.3, 9.9, 9.2],
    ['broadleaf', 157.7, 111, 9.3, 8.8],
    ['osmanthus', 145.5, 90.7, 5.1, 5.4],
    ['broadleaf', 128.1, 101.3, 9.5, 8.2],
    ['broadleaf', 132.2, 115.5, 8.7, 8.2],
    ['broadleaf', 127.1, 118.6, 8.2, 7.9],
    ['globe', 197.1, 129.6, 1.6, 2.1],
    ['globe', 197.3, 132.8, 1.69, 2.2],
    ['globe', 194.1, 129.3, 1.4, 1.92],
    ['globe', 188, 127.2, 1.7, 2.3],
    ['greenBall', 220.8, 139.3, 1.5, 2],
    ['greenBall', 220.9, 141.6, 1.56, 2],
    ['greenBall', 220.3, 144, 1.49, 2.18],
    ['greenBall', 221.6, 135.8, 1.48, 2],
    ['greenBall', 218.3, 137.4, 1.33, 2],
    ['orchard', 210, 115.7, 5.6, 5.1],
    ['orchard', 206.5, 110.7, 6.1, 5.6],
    ['orchard', 207.2, 127.2, 5.5, 5.3],
    ['orchard', 213.5, 122.2, 5.2, 4.8],
    ['orchard', 215.2, 114.6, 5.7, 4.9],
    ['orchard', 208.1, 100.1, 5.3, 5.1],
  ],
)
// Match the inside of the southwest bend. The redbud marker identifies a
// patch, not every flowering stem. The three-storey block across the road is
// not a reliable survey datum in this campus mesh.
record(
  'redbud-bend',
  'F4',
  [],
  [
    ['redbud', -129.9, 317.8, 3.4, 2.8],
    ['redbud', -132.3, 315.5, 3.2, 2.9],
    ['redbud', -127.5, 320.6, 3.5, 2.9],
    ['redbud', -124.9, 323.1, 2.9, 2.5],
    ['redbud', -135.4, 313.8, 3.1, 2.6],
    ['redbud', -138.8, 311.3, 3.4, 2.8],
    ['redbud', -125.7, 316, 3.3, 2.7],
    ['redbud', -121.4, 320.9, 3.1, 2.7],
    ['redbud', -130.8, 312.5, 3.4, 2.8],
    ['globe', -124.6, 332.2, 1.6, 2.2],
    ['globe', -122, 334.2, 1.48, 2.21],
    ['globe', -119.2, 335.9, 1.65, 2.31],
    ['globe', -117, 334, 1.6, 2.07],
    ['orchard', -139.4, 330.1, 7.9, 6.1],
    ['orchard', -147.5, 318.3, 7.7, 5.7],
    ['orchard', -148.4, 300.7, 7.4, 6.3],
    ['orchard', -143.2, 309.6, 7.8, 6.1],
  ],
)
// 桃花, beside the north end of the art building. Low forks within a curved hedge.
record(
  'art-peach',
  'F5',
  [],
  [
    ['peach', 131.6, -113.2, 4.6, 4.9],
    ['peach', 136.3, -110.2, 4.5, 5.3],
    ['peach', 139.5, -108.7, 4.9, 5.6],
    ['peach', 143.1, -107.3, 4.6, 5.1],
    ['peach', 146.5, -106.6, 4.7, 5.2],
    ['twig', 152.7, -106.4, 9.2, 7.2],
    ['twig', 157.6, -114.1, 9.7, 7.5],
    ['broadleaf', 126, -107.6, 8.3, 8.1],
    ['fir', 121.7, -115.1, 9.3, 5.6],
    ['pine', 116.2, -113.7, 9.8, 5.4],
    ['orchard', 116.4, -102.3, 5.4, 4.9],
    ['orchard', 121.7, -101.3, 5.7, 4.6],
    ['orchard', 126.2, -100.7, 5.5, 4.4],
    ['orchard', 130.8, -99.8, 5.1, 4.2],
    ['orchard', 135.7, -97.7, 5.8, 5.1],
  ],
)

// The west arm, viewed from the Library and again looking back from
// the waterside peach grove. Shorter dark heads are distinguishable from
// the tall trees on the outside of the bend. Retain interleaved old trunks.
for (const key of [2561, 2570, 2577, 2630, 2648, 2650, 2652, 2775, 2798, 2857, 2906, 2912, 2947])
  retainedHabit.set(key, ['broadleaf', 'M6', 0.9])
for (const key of [2574, 2581, 2582]) retainedHabit.set(key, ['columnar', 'M6', 0.41])
record(
  'west-cove',
  'M6',
  [],
  [
    ['broadleaf', -81.1, 188.9, 8.1, 7.8],
    ['broadleaf', -85.3, 186.4, 9.18, 8.4],
    ['broadleaf', -87.4, 177.4, 9.2, 8.6],
    ['broadleaf', -94.6, 186.9, 9.8, 8.5],
    ['broadleaf', -100.5, 184.8, 9.3, 8.9],
    ['broadleaf', -92.8, 199.1, 8.5, 7.7],
    ['broadleaf', -103.1, 201.5, 9.3, 8.5],
    ['orchard', -79.5, 193.2, 6.6, 5.7],
    ['twig', -79.9, 183.7, 9.2, 7.1],
    ['twig', -83.7, 181.2, 9.4, 7.9],
    ['broadleaf', -78.3, 160.6, 8.2, 8.2],
    ['broadleaf', -73.2, 156.8, 8.6, 7.8],
    ['broadleaf', -67.4, 156.2, 8.8, 8.4],
    ['osmanthus', -76.3, 154.2, 4.7, 4.3],
    ['broadleaf', -51.5, 133.6, 9.3, 8.8],
    ['broadleaf', -55.4, 142.1, 9.4, 8.1],
    ['broadleaf', -57.3, 124, 9.2, 8.1],
    ['broadleaf', -42.7, 119.9, 8.6, 7.7],
    ['broadleaf', -89.2, 220.4, 8.44, 7.92],
    ['broadleaf', -99.3, 235, 9.1, 8.8],
    ['broadleaf', -94.3, 237.4, 8.7, 8.2],
    ['broadleaf', -91.1, 246.2, 8.6, 8.2],
    ['broadleaf', -81.1, 247.7, 9.2, 8.7],
    ['broadleaf', -79.5, 252.2, 8.1, 7.3],
    ['broadleaf', -75.2, 254.8, 7.9, 7.2],
    ['broadleaf', -59.3, 253.2, 8.2, 7.9],
    ['columnar', -75.5, 242.6, 10.5, 3.9],
    ['columnar', -78.6, 242.2, 10.7, 4.2],
    ['columnar', -83.4, 240.6, 10.9, 4.1],
    ['columnar', -86.2, 239.7, 11.3, 4.1],
    ['columnar', -89.3, 239.1, 10.5, 3.7],
    ['columnar', -92.4, 237.1, 10.2, 3.8],
    ['columnar', -94.6, 234.8, 10.7, 3.9],
    ['columnar', -96.6, 231.9, 10.8, 4.1],
    ['columnar', -98.3, 229.3, 10.1, 3.8],
    ['twig', -87.6, 211.8, 8.4, 6.4],
    ['twig', -95.7, 220.7, 8.7, 6.7],
    ['twig', -97.6, 225.5, 8.4, 6.5],
  ],
)
// Magnolia view towards the raised bed. Preserve the mature trees at its back,
// trim the sunny side lower and pick the separate rounded heads near the path.
record(
  'magnolia-terrace',
  'F1',
  [],
  [
    ['broadleaf', -119.4, 210.6, 10.1, 9.2],
    ['twig', -111.7, 207.7, 11.7, 9],
    ['broadleaf', -130.4, 214.7, 9, 8.3],
    ['twig', -137.9, 228.2, 10.4, 7.8],
    ['twig', -148.2, 227.9, 10.7, 7.8],
    ['broadleaf', -151.3, 215.9, 9.6, 8.5],
    ['greenBall', -135.9, 204.1, 1.17, 2.46],
    ['greenBall', -133.6, 201.1, 1.36, 2.8],
    ['greenBall', -114.8, 197.9, 1.21, 2.45],
    ['greenBall', -108.1, 200.4, 1.1, 2.3],
    ['greenBall', -142.8, 192.5, 1.1, 2.4],
    ['greenBall', -149.4, 188.8, 1.2, 2.56],
    ['orchard', -144.8, 197.2, 5.9, 4.7],
    ['twig', -141.8, 205.4, 10.5, 7.68],
  ],
)
// The 紫荆花2 marker is visible in dorms1, but not an individual stem count.
// The light path splits the dark group north of Shensi and the line of cones.
for (const key of [2827, 2879, 2914, 2897, 2845, 2909]) retainedHabit.set(key, ['broadleaf', 'N5', 0.9])
record(
  'shensi-garden',
  'N5',
  [],
  [
    ['broadleaf', -116.5, -126.3, 9.5, 9.1],
    ['broadleaf', -126.4, -156.7, 10.5, 9.3],
    ['broadleaf', -105, -141.4, 9.74, 8.74],
    ['broadleaf', -87.5, -134.7, 9.04, 8.4],
    ['broadleaf', -92.9, -156.8, 9.08, 8.53],
    ['broadleaf', -87.3, -157.2, 9.8, 9.3],
    ['broadleaf', -125.1, -145, 9.8, 9.05],
    ['broadleaf', -107.5, -151.7, 9.7, 9.1],
    ['broadleaf', -91.8, -145.3, 10.1, 9.1],
    ['broadleaf', -81.2, -153.2, 9.3, 8.7],
    ['twig', -69.1, -141.5, 10.2, 7.9],
    ['broadleaf', -118.7, -117.7, 9.3, 8.53],
    ['orchard', -134.6, -101.6, 5.8, 5.2],
    ['redbud', -129, -117.9, 3.7, 3.8],
    ['redbud', -125.4, -119.4, 3.9, 3.5],
    ['redbud', -132.7, -116.8, 3.5, 3.4],
    ['fir', -153.7, -83.3, 9.22, 4.6],
    ['fir', -151, -74.1, 8.6, 4.8],
    ['pine', -148.4, -64.2, 8.74, 4.54],
    ['pine', -155.8, -91.6, 8.31, 4.6],
    ['broadleaf', -48.1, -58.9, 8.3, 7.9],
    ['broadleaf', -54.1, -57.3, 8.6, 8.1],
    ['broadleaf', -41.8, -76.5, 8.8, 8.1],
    ['broadleaf', -42.7, -67.6, 8.7, 8.3],
    ['broadleaf', -45.1, -91.3, 8.5, 7.8],
    ['pine', -55.7, -43.2, 8.9, 4.6],
    ['pine', -72.7, -45.2, 7.5, 4.42],
    ['twig', -94.8, -69.6, 9.8, 7.65],
    ['twig', -80.8, -31.8, 9.8, 7.8],
    ['twig', -81.9, -35.6, 10.3, 7.6],
    ['broadleaf', -109.9, -73.1, 6.1, 5.6],
    ['broadleaf', -107.7, -76.2, 5.4, 5.1],
    ['fir', -141.3, -71.7, 8.1, 4.7],
    ['fir', -139.3, -85.6, 8.7, 4.44],
    ['pine', -140, -98.4, 8.35, 4.7],
    ['fir', -138.7, -111.1, 8.7, 4.6],
    ['twig', -29.8, -82.6, 10.2, 7.9],
    ['twig', -19.9, -76.3, 9.6, 7.4],
    ['twig', -2.4, -74.8, 10.4, 7.8],
    ['twig', 13.6, -75.7, 10.23, 8.1],
    ['twig', 22.3, -80.1, 10.6, 7.7],
  ],
)
retainedHabit.set(2937, ['pine', 'N5', 0.52])
// North dormitory 1 from two library panorama crops. Three darker crowns
// are visible at the right of the south facade, with open trunks to the left.
// Keep the older pins for this front and the first row behind the east road.
// Do not extrapolate the pattern up to the gate or behind the second building.
for (const key of [709, 711, 713, 715, 719, 2109, 2124]) retainedHabit.set(key, ['orchard', 'N4', 0.71])
for (const key of [721, 723]) retainedHabit.set(key, ['broadleaf', 'N4', 0.79])
for (const key of [2127, 2129, 2130, 2134, 2136, 2138, 2139, 2143])
  retainedHabit.set(key, ['columnar', 'N4', 0.44])
record(
  'north-dorms',
  'N4',
  [],
  [
    ['osmanthus', 275.7, -186.1, 5.3, 4.6],
    ['twig', 194.6, -185.4, 7.42, 6.2],
    ['twig', 202.4, -190.6, 9.1, 7.6],
    ['pine', 205.4, -197.8, 11.7, 7.1],
    ['fir', 205.1, -205.2, 10.46, 5.51],
    ['pine', 204.5, -219.7, 9.8, 6.2],
    ['fir', 201.7, -235.6, 9.75, 6],
    ['twig', 210.7, -201.1, 8.6, 7.2],
    ['twig', 209.7, -211.6, 9.2, 6.91],
    ['twig', 197.2, -207.1, 8.1, 6.4],
    ['orchard', 196.3, -214.6, 6.6, 5.7],
    ['twig', 207.9, -225.4, 8.7, 6.58],
    ['twig', 207.4, -240.2, 8.9, 6.3],
    ['broadleaf', 201.4, -245.5, 8.66, 7.3],
    ['columnar', 298.4, -212.4, 11.5, 4.3],
    ['columnar', 299.1, -219.3, 12.3, 4.8],
    ['columnar', 299, -225.1, 12.05, 4.9],
    ['columnar', 299.4, -232, 11.35, 4.8],
    ['columnar', 299.1, -238.3, 12.1, 4.93],
    ['columnar', 299.2, -245.1, 11.7, 5.1],
    ['columnar', 298.9, -251.4, 11.64, 4.7],
    ['columnar', 298.6, -257.5, 11.4, 4.51],
    ['columnar', 298.1, -263.8, 10.7, 4.4],
    ['columnar', 297.9, -270.9, 11.42, 4.85],
    ['columnar', 297.8, -277.4, 11.4, 4.7],
    ['twig', 303.8, -216.5, 9.4, 6.3],
    ['twig', 304.4, -224.1, 9.6, 6],
    ['twig', 305.4, -231.7, 10.7, 6.2],
    ['twig', 305.2, -238.2, 9.9, 6.7],
    ['broadleaf', 304.6, -244.6, 8.3, 6.1],
    ['twig', 304.1, -251.5, 10.2, 6.9],
    ['twig', 304.4, -259.6, 10.8, 7.25],
    ['twig', 303.5, -267.2, 9.78, 6.5],
  ],
)

// South dormitory side, from both reverse views of the same plaza. The
// canopy is continuous. One point represents a resolved crown clump, not an
// assertion of one trunk or a botanical identification (in particular bamboo).
for (const key of [2710, 2711, 2712, 2714, 2715, 2716, 2717, 2719, 2721, 2723, 2725, 2728, 2900, 2936, 2946])
  retainedHabit.set(key, ['thicket', 'S5', 1.1])
for (const key of [1553, 1560, 1566, 1569, 2942]) retainedHabit.set(key, ['columnar', 'S5', 0.39])
record(
  'south-east-grove',
  'S5',
  [],
  [
    ['orchard', 76.1, 381.6, 7.2, 7.1],
    ['orchard', 76.3, 401.6, 7.6, 7],
    ['orchard', 76.1, 430.7, 7.3, 6.8],
    ['orchard', 76.5, 451.7, 7.2, 6.7],
    ['fir', 102.5, 377.5, 9.4, 5.86],
    ['pine', 109.5, 380.1, 9.1, 5.1],
    ['fir', 126.1, 382.6, 8.8, 4.9],
    ['twig', 132.2, 404.7, 9.5, 7.64],
    ['columnar', 142.2, 404.5, 10.76, 4.1],
    ['columnar', 142.7, 411.8, 10.67, 4.3],
    ['columnar', 143.2, 417.9, 11.2, 4.5],
    ['columnar', 143.3, 425.1, 10.8, 4.2],
    ['columnar', 142.7, 431.5, 11.91, 4.5],
    ['columnar', 143, 438.8, 10.94, 4.33],
    ['columnar', 142.7, 446.3, 11.3, 4.35],
    ['columnar', 142.4, 453.3, 11.6, 4.53],
    ['columnar', 143, 460.7, 10.91, 4.34],
    ['columnar', 142.6, 467.5, 10.4, 4.31],
    ['columnar', 142.1, 473.6, 10.7, 4.11],
    ['twig', 116.8, 414.3, 10.4, 7.8],
    ['twig', 112.7, 421.9, 10.03, 8.2],
    ['twig', 129.8, 428.5, 10.62, 8.4],
    ['thicket', 96.8, 429.1, 7.6, 8.4],
    ['thicket', 104.4, 426.7, 7.8, 8.3],
    ['thicket', 106.8, 433.9, 8.1, 8.7],
    ['thicket', 97.2, 439.2, 8, 8.7],
    ['thicket', 93.2, 437.2, 7.8, 8.2],
    ['thicket', 94.2, 444.3, 8.1, 8.2],
    ['thicket', 88.4, 451.9, 7.5, 8.1],
    ['thicket', 86.2, 460.7, 7.9, 8.9],
    ['thicket', 83.1, 471.7, 7.8, 8.4],
    ['thicket', 81.5, 481.2, 7.5, 8.3],
    ['thicket', 97.4, 457.6, 8.2, 8.8],
    ['thicket', 91.1, 466.3, 7.6, 8.3],
    ['thicket', 97.5, 488, 7.7, 8.3],
    ['thicket', 103.4, 446.7, 8.3, 9.4],
    ['thicket', 106.9, 456.1, 8.8, 9.4],
    ['thicket', 104.5, 463, 8.1, 8.7],
    ['thicket', 104.1, 473.1, 8.2, 9],
    ['thicket', 104.2, 482.5, 7.6, 8.6],
    ['thicket', 101.6, 491.4, 7.9, 8.4],
    ['thicket', 109.7, 444.1, 7.4, 8.7],
    ['thicket', 115.4, 444.4, 8.3, 9.3],
    ['thicket', 116, 453.2, 8.7, 9.2],
    ['thicket', 111.4, 492.9, 7.7, 8.5],
    ['thicket', 125.3, 438.2, 8.1, 9.1],
    ['thicket', 128, 452, 8.7, 9.6],
    ['thicket', 129.8, 488.5, 8.5, 8.8],
    ['thicket', 131.9, 496.7, 7.9, 8.3],
    ['thicket', 115.4, 499, 7.4, 8.4],
    ['thicket', 110.7, 501.2, 7.2, 8.2],
    ['thicket', 80.1, 493.6, 7.1, 7.9],
    // Interior lobes in look2. Overlapping groups represent the closed
    // canopy between the lighter row and the path to the dormitories.
    ['thicket', 117.3, 486, 8.5, 11.74],
    ['thicket', 123.8, 489.3, 8.1, 10.48],
    ['thicket', 119.4, 494.8, 8.3, 10.45],
    ['thicket', 125.4, 497.2, 7.61, 9.84],
    ['thicket', 115.3, 480.7, 8.4, 10.8],
    ['thicket', 90.9, 479.3, 7.66, 10.1],
    ['thicket', 89.1, 485.6, 7.81, 9.85],
    ['thicket', 94.7, 450.7, 7.8, 9.21],
    ['thicket', 99.8, 450.3, 8.3, 9.81],
    ['thicket', 123.8, 456.7, 8.6, 10.43],
    ['thicket', 110.4, 464.6, 8.49, 10.66],
    ['thicket', 129.2, 472.4, 8.14, 10.18],
    ['thicket', 103.3, 439.3, 8.07, 9.47],
    ['thicket', 118.8, 447.3, 7.8, 10.04],
    ['thicket', 113.3, 438.3, 8.15, 10.48],
    ['thicket', 91.4, 461.7, 7.65, 8.84],
  ],
)
// The other side has separate masses, with more visible grass between
// them. The building beyond the photo's path is not mapped accurately.
for (const key of [1738, 1740, 1742, 2699, 2709]) retainedHabit.set(key, ['thicket', 'S6', 1.08])
record(
  'south-west-grove',
  'S6',
  [],
  [
    ['thicket', -7.1, 493.4, 8.2, 8.7],
    ['thicket', -19.7, 481.4, 8.5, 8.8],
    ['thicket', -8.2, 468.2, 7.5, 7.9],
    ['thicket', -24.8, 471.1, 8.3, 8.6],
    ['thicket', -9.6, 459.6, 7.3, 7.8],
    ['thicket', -14.1, 450.2, 8.4, 8.7],
    ['thicket', -16.7, 469.7, 8.1, 8.6],
    ['thicket', -25.4, 491.7, 7.8, 8.5],
    ['thicket', -24.5, 461.5, 8.4, 9.4],
    ['thicket', -30.6, 463.1, 8.71, 10.26],
    ['thicket', -32.6, 472.5, 8.1, 9.8],
    ['thicket', -28.2, 482.4, 8.6, 9.84],
    ['thicket', -29.1, 488.4, 7.9, 9.69],
    ['thicket', -17.3, 460.6, 8.4, 9.16],
    ['thicket', -18.1, 453.1, 8.55, 9.98],
    ['thicket', -14.3, 474.1, 7.9, 9.17],
    ['thicket', -15.2, 487.7, 7.5, 9.61],
    ['pine', -11.3, 438.8, 10.1, 5.2],
    ['fir', -16.6, 423.2, 9.1, 5.11],
    ['twig', -12.5, 441.6, 9.2, 7.3],
    ['twig', -12.8, 483.6, 9.92, 8.1],
    ['twig', -24.4, 477.6, 10.3, 7.8],
  ],
)
// East gate looking west. The vertical name pier, the two receding rows of
// balconies and the small booth place the first two photographs at the east
// entrance. The third photograph (sign marked south entrance) is excluded.
// The first tree has pale flaking bark. The exact identity and the dormant
// season of the other open broad crowns have not been established. Keep all
// coordinates and heights, even where the building and gate disagree.
for (const [key, habit, ratio] of [
  [219, 'broadleaf', 0.83],
  [221, 'plane', 0.96],
  [225, 'broadleaf', 0.87],
  [226, 'broadleaf', 0.86],
  [227, 'twig', 0.83],
  [305, 'twig', 0.83],
  [307, 'twig', 0.78],
  [346, 'twig', 0.71],
  [348, 'twig', 0.84],
  [350, 'twig', 0.79],
  [353, 'twig', 0.77],
  [357, 'twig', 0.79],
  [359, 'twig', 0.76],
  [362, 'twig', 0.84],
] as const)
  retainedHabit.set(key, [habit, 'E3', ratio])
// The south side of the *exterior* east approach is yellow cross-hatched
// pavement and parked bikes, not the previous mirrored decorative bush row.
// Stop at the visible foreground. Keep the mirror side and out-of-frame points.
// The second photo resolves dark clumps just inside the spiked metal fence.
record('east-pier', 'E3', ids(230, 247), [
  ['bush', 302.68, -319.24, 1.62, 2.17],
  ['thicket', 302.73, -316.94, 2.74, 3.34],
  ['bush', 302.39, -314.54, 1.45, 2.34],
  ['bush', 302.18, -312.26, 1.53, 2.15],
])
// The southwest tree scatter predates the P footprint. Only replace
// conflicting estimates and the row within the photographed forecourt.
// Low, pruned deciduous trees with pale trunks, species unresolved.
const pCourt = record('hongde-approach', 'P1', [
  1680,1681,1683,1684,1686,1687,1688,1689,1691,
  2795,2802,2858,2860,2867,2903,2911,2921,2922,2964,2967,
])
for (const z of [462, 469]) for (let i = 0; i < 7; i++)
  pCourt.push(['orchard', -301 + 10*i, z, 3.25 + (i%3)*.27, 4.2])
for (const z of [380,393,403,419,438,448])
  pCourt.push(['twig', -216, z, 3.4, 4.1])
// 0315: clear the parked-car bays. The four original pines occupied the
// asphalt. The front row is deciduous with broader darker crowns behind.
record('office-north', 'I1', [2045,2046,2047,2048], [
  ['broadleaf',-258.47,101.1,9.75,6.35], ['twig',-257.78,117.18,8.48,4.63],
  ['broadleaf',-237.8,102.18,10.19,6.83], ['twig',-237.79,116.87,8.26,4.82],
])
export const planting = groups
