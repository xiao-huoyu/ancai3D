import { siteOf, type Place } from './campus'

// Compositions in the scene, not survey dimensions. Yaw 0 faces north.
// Use a near side of large groups as the pivot to keep the foreground readable.
// The recommended elevations clear the roofs along a horizontal revolution.
// They determine the opening shot only. Dragging can still pass either pole.
type Shot = [
  yawDegrees: number,
  tiltDegrees: number,
  span: number,
  aimY: number,
  note: string,
  offsetX?: number,
  offsetZ?: number,
]
const views: Record<string, Shot> = {
  south_gate: [-17, 48, 24, 2.25, '校名立在草地上。面朝学校，走右侧绿棚下的人行口进校，前方是礼仪广场和明德楼。'],
  boxue_plaza: [78, 36, 82, 2.2, '从西门沿中轴向东走，经过广场上的奇石就是图书馆西入口。'],
  riyue_bridge: [24, 36, 64, 1.2, '石桥横跨明湖。沿两条低矮绿带中间向北走到图书馆，向南走到明德楼。'],
  ceremony_plaza: [-24, 35, 87, 2, '从升旗台回望南门，再往北看，明德楼的玻璃连廊正对广场。', 0, -9],
  mingde: [-18, 17, 78, 9, '从广场看，两侧楼翼之间架着玻璃连廊。转到背面，可以看到临湖的入口。'],
  minghu: [
    33,
    42,
    122,
    1,
    '正中是通往图书馆的石桥，西岸木桥通往种着垂柳的小岛，东岸的石板步道绕过五座花池。',
    -13,
    6,
  ],
  library: [86, 11, 78, 12.6, '朝西门的弧形玻璃幕墙围出大开口，右侧竖排馆名。透过开口可看到中庭采光顶。', -5],
  shensi: [-26, 27, 64, 9, '东侧两层连廊分成三跨，透过栏杆能看见内院和对面的高廊。'],
  guangxue: [204, 22, 64, 8, '入口朝向慎思楼。转到靠近西门的一侧，可以看到弧形窗和屋顶格架。'],
  boya: [-18, 26, 87, 8, '先看南侧成排的窗格，再从高处观察楼体东侧的折角和退台。'],
  bowen: [22, 23, 67, 9, '与博雅楼隔路相望。转到两栋楼之间，可以对照高出的端部和窗带。'],
  yishu: [-26, 28, 85, 7, '南面是夹在两座石墙间的五层玻璃门厅，转到西侧是三层弧形翼楼和外挑竖肋。尺寸按照片估算。'],
  hongde: [-52, 15, 73, 10.5, '从东南看宽阶和转角格栅，北端柱廊旁有竖排楼名。楼位和高度按校图及照片估算。', 0],
  qiuzhen: [162, 22, 81, 10, '玻璃连廊横跨两翼，西翼转角雨棚下是校史馆，向西可见弘德楼。'],
  duxing: [65, 24, 69, 8, '从明湖一侧看内凹的入口。升高后，能看到围绕中庭的两排屋顶格架。'],
  office_1: [166, 17, 54, 9, '北入口朝向体育馆。弧窗下是悬挑玻璃雨棚和三组门。西边有弧形转角，东面能看到院落和两段雨廊。'],
  office_2: [-21, 36, 60, 9, '校医院与办公区共用这栋楼的模型。'],
  nanyuan_dorm: [
    -20,
    29,
    106,
    8,
    '六栋楼分两列排开，青色坡屋顶下是一排排阳台。楼间距和楼号位置为示意。',
    0,
    9,
  ],
  beiyuan_dorm: [
    18,
    31,
    116,
    8,
    '从楼间看阳台和坡屋顶。楼号请以现场为准。',
    -39,
    24,
  ],
  beiyuan_canteen: [16, 28, 131, 4.5, '南侧有绿顶外梯。升高看屋顶，可以找到楼内的天井。'],
  nanyuan_canteen: [114, 22, 88, 5, '沿西面找到竖排的“南苑”二字，传送后可以步行进入一层门廊。'],
  gym: [
    43,
    28,
    145,
    7.5,
    '从西南角看大小两个拱顶。南侧双梯通向门厅，斜檐上有一排深窗。每个拱顶各有三组双排采光带。',
    0,
    12,
  ],
  west_stadium: [-64, 32, 158, 4, '转向跑道西侧，能看到蓝绿色座椅和弧形看台顶棚。'],
  east_stadium: [28, 37, 152, 4, '沿跑道转一圈，朝西能望见明湖和图书馆。'],
  east_basketball: [-51, 42, 187, 2, '在球场上方俯看成排的篮架，向南转还能看到东操场。'],
  west_tennis: [-35, 42, 108, 2, '五片场地在体育馆以北。拉近镜头可以看到球网和场地边线。'],
  hospital: [
    16,
    27,
    37,
    6,
    '这里只展示与 2 号行政楼共用的楼体，请勿用于就医导航。',
    0,
    9,
  ],
  east_gate: [-79, 38, 22, 2.8, '从校外看门梁和岗亭，向西可以望见校园。'],
  west_gate: [
    85,
    26,
    32,
    3.44,
    '校名沿弧形门梁排开，两侧各有方格廊架。穿过任一侧通道，可沿中轴花坛走向图书馆。',
  ],
  qingchun_market: [-28, 28, 94, 3, '沿两排店铺中间的小路向北看。店面和招牌为场景示意。', 0, 19],
}
// Each first choice reuses the recommended composition. Closer views
// prioritise a particular feature, without restricting manual rotation.
const details: Record<string, [string, Shot][]> = {
  hongde: [
    ['全貌', views.hongde],
    ['正门', [-93, 4, 17.85, 3.48, '校训石后是宽台阶，通往架空平台。右侧是底层穿廊。', 41, 20]],
    ['楼名', [-125, 6, 31, 8, '东北角是金色楼名和深色拼音，玻璃棚沿侧路延伸。', 33, -34]],
    ['院落', [-48, 57, 86, 9, '从楼顶看两翼和内院。后侧开窗与院内细节为推定。']],
  ],
  qiuzhen: [
    ['全貌', views.qiuzhen],
    ['校史馆', [-144, 4, 15.9, 5.6, '玻璃连廊旁的挑檐下可见校史馆中英文馆名。', -10, -24]],
    ['北立面', [180, 13, 61, 9, '向西侧看灰色石材框窗和两层高的入口。', -7, -21]],
    ['两楼', [-162, 41, 161, 8, '校史馆在求真楼西翼，另一侧道路通往弘德楼。', -48, -5]],
  ],
  library: [
    ['西面', views.library],
    ['明湖侧', [0, 11, 78, 14, '从明湖望向竖向窗格和入口外梯。', 0, 7]],
    ['东面', [-99, 14, 75, 15, '弧形玻璃框后是内退的浅色墙体和竖向窄窗。', 5]],
    ['中庭', [57, 55, 81, 14, '两翼屋顶格架之间是中庭和玻璃采光顶。']],
  ],
  yishu: [
    ['全貌', views.yishu],
    ['弧形翼楼', [74, 9, 54, 7, '白色墙板和窄窗夹在竖肋之间，肋顶向外挑出，底层中部是红色双扇门。', -14, 4]],
    ['侧门', [97, 6, 25, 4.4, '菱格石材围着内凹的门洞。这处入口的用途还没有确认。', -14, -25]],
    ['门厅', [0, 5, 26, 4.6, '蓝色门头写着安徽财经大学美学教育中心，左侧是艺术学院，右侧是润石美术馆。', 0, 30]],
  ],
  gym: [
    ['全貌', views.gym],
    ['南入口', [0, 10, 62, 8.5, '两排红色方格在玻璃门上方，双梯之间可见金色运动图案。', 0, 64.8]],
    ['东面', [-91, 23, 129, 9, '从东侧对照两座拱顶的高差与侧门平台。', 20]],
    ['屋顶', [-65, 58, 154, 9, '可见两座拱顶的六组双排采光带。']],
  ],
  west_gate: [
    ['校外', views.west_gate],
    ['门房', [51, 22, 44, 3.25, '侧面看门房、方格廊和两层门梁。', 0, 7]],
    ['校内', [-90, 19, 36, 3.02, '从花坛回望门廊、圆灌木和两侧通道。']],
    ['中轴', [90, 13, 86, 4.55, '沿中轴由西门望向图书馆。', 43]],
  ],
}
export function anglesOf(p: Place) {
  return details[p.id]?.map(([label]) => label) ?? []
}
export function exterior(p: Place, angleIndex = 0) {
  const options = details[p.id]
  const index = options?.[angleIndex] ? angleIndex : 0
  const [bearing, angle, span, y, note, dx = 0, dz = 0] = options?.[index][1] ??
    views[p.id] ?? [0, 25, 65, 9, '拖动画面环看，放大查看细节。']
  const site = siteOf(p)
  return {
    x: site.x + dx,
    z: site.z + dz,
    y,
    yaw: (bearing * Math.PI) / 180,
    tilt: (angle * Math.PI) / 180,
    span,
    index,
    note,
  }
}
