import type { Scene, Opening, Point, Item } from '../../../src/core.ts'
export type Zone = { door: Opening; access: Point[]; arcs: Point[][] }
export function doorSpec(o: Opening): {
  type: 'single' | 'double' | 'passage' | 'sliding' | 'roller'
  linear: boolean
  amount: number
  span: number
  depth: number
  angle: number
  out: boolean
  finish: 'oak' | 'walnut' | 'white' | 'glass'
  leaves: { pivot: number; sign: number }[]
}
export function zones(s: Scene): Zone[]
export function polygonsOverlap(a: Point[], b: Point[]): boolean
export function blocks(zone: Zone, item: Item): boolean
