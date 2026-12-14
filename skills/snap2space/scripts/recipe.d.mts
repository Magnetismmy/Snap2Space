export type Triple = [number, number, number]
export const palette: Record<
  | 'oak'
  | 'walnut'
  | 'fabric'
  | 'leather'
  | 'steel'
  | 'brass'
  | 'paint'
  | 'stone'
  | 'ceramic'
  | 'mirror',
  string
>
export type Part = {
  shape: 'box' | 'cylinder' | 'sphere'
  size: Triple
  at: Triple
  material: keyof typeof palette
  color?: string
  radius?: number
}
export type Recipe = { id: string; name: string; parts: Part[] }
export function measure(recipe: Recipe): Triple
