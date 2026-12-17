import { measure } from '../skills/snap2space/scripts/recipe.mjs'
import type { Scene, Item, Size, Mat, Point } from './core.ts'
import { uid } from './core.ts'
export const presets: Record<string, [string, string, Size, string]> = {
  velvet: ['丝绒长椅', '休闲', [2.19, 0.79, 1.02], '#606e65'],
  shellSeat: ['贝壳休闲椅', '休闲', [0.83, 0.69, 0.57], '#c28451'],
  reception: ['石材礼宾台', '商用', [4.2, 1.24, 1.05], '#d4c3ab'],
  rings: ['星环吊灯', '装饰', [2.6, 1.55, 2.6], '#d6af6e'],
  column: ['黄铜柱饰', '装饰', [0.62, 4.6, 0.62], '#8b6844'],
  canvasArt: ['抽象壁画', '装饰', [3, 1.6, 0.08], '#b98550'],
  plinth: ['雕塑展台', '商用', [1, 1.92, 1], '#e1d4bf'],
  pendant: ['金属吊灯', '装饰', [0.55, 1, 0.55], '#302e29'],
  tree: ['景观树', '装饰', [1.48, 2.65, 1.48], '#577253'],
  lowTable: ['岩板茶几', '休闲', [1.65, 0.36, 0.81], '#b6a48b'],
  benchSeat: ['卡座', '商用', [2.3, 1.1, 0.78], '#733b2d'],
  espresso: ['咖啡机', '商用', [0.85, 0.51, 0.5], '#bbc0bd'],
  barStool: ['高脚凳', '商用', [0.44, 0.78, 0.44], '#894526'],
  barberChair: ['理发椅', '商用', [0.78, 1.12, 1.1], '#995036'],
  mirror: ['拱形镜台', '商用', [1.32, 2.55, 0.44], '#976345'],
  desk: ['接待前台', '商用', [1.96, 1.08, 0.72], '#c89560'],
  vintage: ['复古理发椅', '商用', [0.75, 1.1, 1], '#b87643'],
  wash: ['洗头床', '商用', [0.79, 1, 1.65], '#47423c'],
  cart: ['工具推车', '商用', [0.48, 0.86, 0.39], '#373531'],
  shelf: ['展示架', '商用', [1.4, 2, 0.4], '#966846'],
  sofa: ['双人沙发', '休闲', [2.1, 0.88, 0.91], '#788069'],
  lounge: ['休闲单椅', '休闲', [0.95, 0.88, 0.88], '#dcaf77'],
  tea: ['圆茶几', '休闲', [0.88, 0.42, 0.88], '#a0653a'],
  plant: ['天堂鸟', '装饰', [0.89, 1.83, 0.89], '#527544'],
  light: ['球形吊灯', '装饰', [0.38, 0.92, 0.38], '#fff3cf'],
  rug: ['编织地毯', '装饰', [2.55, 0.018, 1.68], '#c1a37a'],
  divider: ['木格栅', '装饰', [1.6, 2.65, 0.13], '#916949'],
  lamp: ['落地灯', '装饰', [0.55, 1.61, 0.55], '#efe3cb'],
  cabinet: ['电视柜', '家居', [1.8, 0.55, 0.45], '#b88754'],
  bed: ['双人床', '家居', [1.8, 1, 2.12], '#e1d3bc'],
  closet: ['衣柜', '家居', [1.65, 2.32, 0.6], '#ae9476'],
  table: ['餐桌', '家居', [1.6, 0.76, 0.88], '#ac7942'],
  chair: ['餐椅', '家居', [0.49, 0.85, 0.53], '#926246'],
  office: ['办公桌', '家居', [1.45, 0.76, 0.73], '#c4a177'],
  guestChair: ['弓形访客椅', '商用', [0.52, 0.92, 0.51], '#262c31'],
  sinkUnit: ['水槽地柜', '家居', [1.8, 1.17, 0.62], '#c6a17c'],
  basinUnit: ['悬空双抽洗手台', '家居', [1.2, 0.794, 0.56], '#b87b53'],
  frostScreen: ['三联磨砂隔断', '商用', [2.4, 2.55, 0.069], '#afbfbd'],
  bambooBlind: ['竹编卷帘', '装饰', [1.6, 0.498, 0.08], '#875b37'],
  spotTrack: ['三头轨道射灯', '装饰', [0.083, 0.2, 2.4], '#242a2d'],
  toilet: ['连体马桶', '家居', [0.38, 0.866, 0.7], '#eeefeb'],
  squatPan: ['防滑蹲便器', '家居', [0.44, 0.126, 0.62], '#eeefeb'],
  dressingTable: ['胡桃木梳妆台', '家居', [1.1, 1.561, 0.48], '#86593d'],
  displayCase: ['窄边陈列柜', '家居', [0.76, 1.74, 0.3765], '#764e36'],
  towelRail: ['单杆毛巾架', '家居', [0.69, 0.054, 0.089], '#afb7b8'],
  oakStool: ['橡木方凳', '家居', [0.39, 0.45, 0.39], '#c6a17c'],
  slatBench: ['木格条凳', '家居', [1.32, 0.45, 0.376], '#b58863'],
  ceilingDisc: ['薄圆吸顶灯', '装饰', [0.42, 0.091, 0.42], '#625246'],
  extractor: ['百叶排风扇', '家居', [0.4, 0.4, 0.0765], '#d8d4c9'],
}
export function library(s: Scene) {
  if (!s.recipes?.length) return presets
  const all = { ...presets }
  for (const r of s.recipes)
    all[r.id] = [r.name, '自定义', measure(r), '#c89e78']
  return all
}
export const colors: Mat[] = [
  ['cream', 'paint', '#efe5d5'],
  ['white', 'paint', '#f5f4ef'],
  ['sage', 'paint', '#889585'],
  ['rust', 'paint', '#b56946'],
  ['coal', 'paint', '#413e39'],
  ['blue', 'paint', '#6c818c'],
  ['oak', 'wood', '#ce9e6a'],
  ['walnut', 'wood', '#895836'],
  ['tiles', 'tile', '#e2ddd2'],
  ['stone', 'cement', '#b8b4ab'],
  ['linen', 'paper', '#d3bfa1'],
  ['slats', 'slat', '#b88759'],
].map(([id, preset, color]) => ({ id, preset, color }))
export const matNames = [
  '奶油白',
  '雪白',
  '鼠尾草',
  '陶土',
  '炭黑',
  '雾蓝',
  '橡木',
  '胡桃木',
  '瓷砖',
  '微水泥',
  '壁纸',
  '格栅',
]
const mountingHeights: Record<string, number> = {
  basinUnit: 0.36,
  bambooBlind: 1.88,
  extractor: 2.05,
  towelRail: 1.15,
}
export function item(
  prefab: string,
  x = 0,
  z = 0,
  yawDeg = 0,
  baseM = mountingHeights[prefab] ?? 0,
): Item {
  return {
    id: uid(),
    prefab,
    positionXZ: [x, z],
    baseM,
    yawDeg,
    sizeWHD: [...presets[prefab][2]],
  }
}
export function room(name: string, shape = 'rect'): Scene {
  const pts: Point[] =
    shape === 'L'
      ? [
          [0, 0],
          [8, 0],
          [8, 3.6],
          [5, 3.6],
          [5, 6],
          [0, 6],
        ]
      : [
          [0, 0],
          [8, 0],
          [8, 6],
          [0, 6],
        ]
  const s: Scene = {
    version: '0.1',
    roomId: uid(),
    variantId: 'A',
    revision: 1,
    name,
    brief: '',
    sources: [],
    room: {
      heightM: 3.15,
      thicknessM: 0.16,
      floor: 'oak',
      ceiling: 'white',
      walls: pts.map((startXZ, i) => ({
        id: 'w' + i,
        startXZ,
        material: 'cream',
      })),
    },
    materials: structuredClone(colors),
    openings: [],
    items: [],
    notes: [],
  }
  if (shape === 'demo') {
    s.openings = [
      {
        id: 'door1',
        kind: 'door',
        wallId: 'w2',
        centerM: 3.55,
        sillM: 0,
        widthM: 1.45,
        heightM: 2.5,
      },
      ...[1.62, 4.38].map((centerM, i) => ({
        id: 'window' + i,
        kind: 'window' as const,
        wallId: 'w3',
        centerM,
        sillM: 0.32,
        widthM: 2.25,
        heightM: 2.52,
      })),
    ]
    s.items = [
      ...[1.55, 3.68, 5.81].flatMap((x, i) => [
        item('mirror', x, 0.23),
        item('barberChair', x, 1.53, i === 0 ? 163 : 188),
      ]),
      item('shelf', 7.68, 1.05, -90),
      item('cart', 4.72, 1.35),
      item('plant', 7.31, 2.42),
      item('rug', 1.71, 4.4, 90),
      item('sofa', 0.71, 4.38, 90),
      item('tea', 2.04, 4.43, 0, 0.02),
      item('plant', 0.61, 2.69),
      item('desk', 6.28, 4.72),
      item('plant', 7.48, 5.37),
      item('light', 5.85, 4.74, 0, 2.23),
      item('light', 6.52, 4.74, 0, 2.23),
    ]
    s.notes = [
      {
        id: uid(),
        author: 'agent',
        status: 'info',
        text: '演示空间按 8 × 6 米估算，层高 3.15 米。可选中任意墙面，按实测长度校准。',
        targetId: s.roomId,
      },
    ]
  }
  return s
}
