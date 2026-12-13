import { item, room } from './catalog.ts'
import { type Scene, type Size, validate } from './core.ts'
export const exhibits = {
  hotel: ['云庭 · 酒店大堂', 'HOTEL LOBBY', '暖石、黄铜与挑高礼宾区'],
  cafe: ['深焙 · 街角咖啡', 'COFFEE HOUSE', '胡桃木、暗红皮革与暖光吧台'],
  gallery: ['留白 · 当代艺廊', 'ART GALLERY', '冷白天光下的雕塑与画作'],
  salon: ['木序理发工作室', 'HAIR STUDIO', '橡木、镜面与连续工位'],
}
export type Exhibit = keyof typeof exhibits
export function protectedScene(s: Scene) {
  return (
    s.variantId === 'A' &&
    ((s.roomId.startsWith('showcase_') &&
      Object.hasOwn(exhibits, s.roomId.slice(9))) ||
      (s.revision === 1 &&
        s.name === exhibits.salon[0] &&
        s.notes.some(
          (n) =>
            n.author === 'agent' && n.text.startsWith('演示空间按 8 × 6 米'),
        )))
  )
}
export function exhibit(key: Exhibit) {
  const s = room(exhibits[key][0], key === 'salon' ? 'demo' : 'rect')
  s.roomId = 'showcase_' + key
  for (const note of s.notes) note.targetId = s.roomId
  if (key === 'salon') return validate(s)
  const [width, depth, height] =
    key === 'hotel'
      ? [14, 10, 5.2]
      : key === 'cafe'
        ? [9.6, 7, 3.38]
        : [12, 8.6, 4.2]
  s.room.heightM = height
  s.room.walls.forEach((wall, j) => {
    wall.startXZ = [j === 1 || j === 2 ? width : 0, j >= 2 ? depth : 0]
    wall.material =
      key === 'gallery'
        ? 'white'
        : key === 'cafe'
          ? j === 0
            ? 'slats'
            : 'coal'
          : j === 0
            ? 'walnut'
            : 'cream'
  })
  const put = (
    prefab: string,
    x: number,
    z: number,
    angle = 0,
    color?: string,
    size?: Size,
    base = 0,
  ) => {
    const i = item(prefab, x, z, angle, base)
    if (color) i.material = color
    if (size) i.sizeWHD = size
    s.items.push(i)
  }
  const overhead = (kind: string, x: number, z: number, size: Size) =>
    put(kind, x, z, 0, undefined, size, height - size[1])
  const opening = (
    j: number,
    centerM: number,
    widthM: number,
    heightM: number,
    sillM = 0,
  ) => {
    s.openings.push({
      id: 'entry' + s.openings.length,
      wallId: 'w' + j,
      kind: sillM ? 'window' : 'door',
      centerM,
      widthM,
      heightM,
      sillM,
    })
  }
  opening(2, width / 2, key === 'hotel' ? 2.7 : 1.8, Math.min(3, height - 0.48))
  if (key === 'hotel' || key === 'cafe') {
    s.openings[0].doorType = key === 'hotel' ? 'sliding' : 'roller'
    s.openings[0].openPercent = 100
  }
  if (key === 'hotel') {
    s.room.floor = 'tiles'
    s.lighting = { kelvin: 3450, lamps: 94, day: 64, exposure: 96 }
    for (const z of [1.8, 5, 8.2]) opening(3, z, 2.86, 4.33, 0.26)
    opening(1, 2, 1.75, 2.8)
    put('canvasArt', 7, 0.115, 0, undefined, [5.1, 2.43, 0.19], 1.5)
    put('reception', 7, 2.26, 0, undefined, [5.2, 1.31, 1.14])
    overhead('rings', 7, 5.55, [3.65, 2.12, 3.65])
    for (const side of [-1, 1]) {
      put('divider', 7 + side * 4.64, 0.21, 0, 'walnut', [3.5, 5.12, 0.24])
      put('tree', 7 + side * 3.76, 1.44, 0, undefined, [1.61, 3.04, 1.61])
      put('column', 7 + side * 5.72, 3.64, 0, undefined, [0.68, height, 0.68])
      put('column', 7 + side * 5.72, 8.83, 0, undefined, [0.68, height, 0.68])
      put('rug', 7 + side * 3.9, 6.22, 90, 'linen', [4.23, 0.022, 3.2])
      put(
        'velvet',
        7 + side * 4.99,
        6.27,
        -side * 90,
        'sage',
        [2.73, 0.91, 1.06],
        0.023,
      )
      put('lowTable', 7 + side * 3.73, 6.27, 90, undefined, undefined, 0.023)
      for (const d of [-1, 1])
        put(
          'shellSeat',
          7 + side * 2.72,
          6.27 + d * 0.96,
          side * 90 + d * side * 24,
          undefined,
          [0.95, 0.82, 0.78],
          0.023,
        )
      put('plinth', 7 + side * 3.14, 8.96, 0, undefined, [0.75, 1.68, 0.75])
    }
  }
  if (key === 'cafe') {
    s.room.floor = 'walnut'
    s.room.ceiling = 'coal'
    s.lighting = { kelvin: 2880, lamps: 102, day: 24, exposure: 106 }
    opening(3, 3.6, 5.52, 2.56, 0.32)
    for (const x of [2.35, 4.1, 5.85])
      put('shelf', x, 0.24, 0, 'walnut', [1.68, 2.59, 0.42])
    put('desk', 4.1, 1.88, 0, 'walnut', [4.95, 1.28, 0.85])
    put('espresso', 4.64, 1.85, 0, undefined, undefined, 1.04)
    put('tree', 0.76, 1.08, 0, undefined, [1.21, 2.36, 1.21])
    for (const x of [2.46, 3.56, 4.66, 5.76]) {
      put('barStool', x, 2.88)
      overhead('pendant', x, 1.87, [0.45, 1.19, 0.45])
    }
    for (const z of [1.95, 4.49]) {
      put('benchSeat', 9.09, z, -90)
      put('table', 8.07, z, 90, 'walnut', [1.35, 0.74, 0.73])
      for (const a of [-1, 1]) put('chair', 7.39, z + a * 0.405, 90, 'walnut')
      put('canvasArt', 9.53, z, -90, 'rust', [1.88, 1.13, 0.084], 1.44)
    }
    for (const x of [1.52, 3.36]) {
      put('tea', x, 4.98, 0, 'walnut', [0.78, 0.72, 0.78])
      for (const a of [-1, 1])
        put('shellSeat', x, 4.98 + a * 0.78, a > 0 ? 180 : 0, 'rust')
      overhead('pendant', x, 4.98, [0.6, 1.45, 0.6])
    }
    put('plant', 8.9, 6.3)
  }
  if (key === 'gallery') {
    s.room.floor = 'stone'
    s.lighting = { kelvin: 5200, day: 106, lamps: 62, exposure: 102 }
    for (const z of [2.2, 6.4]) opening(3, z, 3.75, 3.5, 0.28)
    for (const x of [2, 6, 10])
      put(
        'canvasArt',
        x,
        0.075,
        0,
        x === 6 ? 'blue' : x === 2 ? 'rust' : 'sage',
        [2.76, 2.15, 0.09],
        0.96,
      )
    put('canvasArt', 11.91, 3.6, -90, 'coal', [4.1, 2.75, 0.12], 0.74)
    for (const [x, z, k] of [
      [2.25, 3.3, 0.88],
      [5.25, 3.85, 1.38],
      [8.85, 2.8, 0.94],
      [9.92, 6.3, 0.73],
    ]) {
      put('plinth', x, z, x * 13, 'white', [k, 2.05 * k, k])
    }
    put('benchSeat', 3.14, 6.42, 180, 'coal', [3.15, 0.64, 0.7])
    put('shellSeat', 7.94, 6.49, 153, 'blue')
  }
  return validate(s)
}
