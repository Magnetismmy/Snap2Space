import type { Part, Recipe } from '../skills/snap2space/scripts/recipe.mjs'

// Normalized versions of the visitor chair, kitchen, glazing and bathroom fittings.
// Local front = +Z. The renderer uses the same materials as room recipes.
type M = Part['material']
const dark = '#242a2d',
  metal = '#afb7b8',
  ivory = '#f1ede6',
  oak = '#c6a17c'
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: M,
  color: string,
  radius = 0,
): Part => ({
  shape: 'box',
  size: [w, h, d],
  at: [x, y, z],
  material,
  color,
  ...(radius ? { radius } : {}),
})
const rod = (
  d: number,
  h: number,
  x: number,
  y: number,
  z: number,
  color = metal,
): Part => ({
  shape: 'cylinder',
  size: [d, h, d],
  at: [x, y, z],
  material: 'steel',
  color,
})
const repeat = (n: number, f: (j: number) => Part) =>
  Array.from({ length: n }, (_, j) => f(j))
const both = (f: (sign: number) => Part[]) => [-1, 1].flatMap(f)
const chair = [
  box(0.46, 0.077, 0.45, 0, 0.42, 0, 'fabric', '#262c31', 0.036),
  box(0.46, 0.433, 0.047, 0, 0.487, -0.209, 'fabric', '#30383b', 0.021),
  ...both((k) => [
    box(0.028, 0.028, 0.51, k * 0.228, 0, 0, 'steel', dark, 0.013),
    box(0.028, 0.429, 0.028, k * 0.228, 0.014, 0.239, 'steel', dark, 0.013),
    box(0.028, 0.03, 0.45, k * 0.228, 0.41, 0.025, 'steel', dark, 0.013),
    box(0.042, 0.033, 0.38, k * 0.239, 0.645, -0.017, 'paint', dark, 0.015),
    box(0.026, 0.192, 0.026, k * 0.234, 0.469, 0.151, 'steel', dark, 0.012),
    box(0.026, 0.19, 0.026, k * 0.234, 0.469, -0.188, 'steel', dark, 0.012),
    box(0.026, 0.435, 0.028, k * 0.219, 0.478, -0.222, 'steel', dark, 0.012),
  ]),
  box(0.46, 0.025, 0.028, 0, 0, -0.24, 'steel', dark, 0.012),
  box(0.45, 0.026, 0.025, 0, 0.892, -0.222, 'steel', dark, 0.012),
]
const tap = (base: number, z: number) => [
  rod(0.045, 0.038, 0, base, z),
  rod(0.029, 0.294, 0, base, z),
  box(0.031, 0.032, 0.193, 0, base + 0.268, z + 0.082, 'steel', metal, 0.012),
  rod(0.033, 0.059, 0, base + 0.238, z + 0.164),
  box(0.015, 0.07, 0.016, 0.025, base + 0.045, z, 'steel', metal, 0.006),
]
const sink = [
  box(1.75, 0.745, 0.54, 0, 0.07, 0, 'oak', oak),
  box(1.65, 0.07, 0.48, 0, 0, 0, 'walnut', '#705544'),
  ...repeat(4, (j) =>
    box(0.43, 0.715, 0.023, (j - 1.5) * 0.436, 0.09, 0.277, 'oak', oak, 0.005),
  ),
  ...repeat(4, (j) =>
    box(
      0.19,
      0.015,
      0.022,
      (j - 1.5) * 0.436,
      0.76,
      0.297,
      'steel',
      dark,
      0.006,
    ),
  ),
  ...both((k) => [
    box(0.575, 0.055, 0.62, k * 0.6125, 0.815, 0, 'stone', '#a49f94', 0.004),
  ]),
  box(0.65, 0.055, 0.14, 0, 0.815, -0.24, 'stone', '#a49f94'),
  box(0.65, 0.055, 0.08, 0, 0.815, 0.27, 'stone', '#a49f94'),
  box(0.65, 0.01, 0.4, 0, 0.82, 0.03, 'steel', '#60696d'),
  ...both((k) => [
    box(0.02, 0.059, 0.4, k * 0.316, 0.816, 0.03, 'steel', metal),
    box(0.65, 0.059, 0.018, 0, 0.816, 0.03 + k * 0.193, 'steel', metal),
  ]),
  rod(0.072, 0.004, 0, 0.83, 0.03, dark),
  ...tap(0.87, -0.24),
]
const vanity = [
  box(1.16, 0.45, 0.48, 0, 0, 0, 'walnut', '#855238', 0.009),
  ...repeat(2, (i) =>
    box(
      1.15,
      0.201,
      0.025,
      0,
      0.011 + 0.222 * i,
      0.251,
      'walnut',
      '#b87b53',
      0.006,
    ),
  ),
  box(1.2, 0.044, 0.56, 0, 0.45, 0, 'stone', '#d5c8b5', 0.009),
  box(0.65, 0.028, 0.35, 0, 0.494, 0.048, 'ceramic', '#c6c9c7', 0.012),
  ...both((k) => [
    box(0.038, 0.087, 0.369, 0.312 * k, 0.491, 0.05, 'ceramic', ivory, 0.015),
    box(
      0.641,
      0.087,
      0.035,
      0,
      0.491,
      0.05 + k * 0.17,
      'ceramic',
      ivory,
      0.015,
    ),
  ]),
  rod(0.052, 0.005, 0, 0.522, 0.045),
  ...tap(0.494, -0.206),
]
const screen = [
  ...repeat(3, (j) =>
    box(0.781, 2.048, 0.027, (j - 1) * 0.792, 0.038, 0, 'paint', '#afbfbd'),
  ),
  ...repeat(3, (j) =>
    box(0.781, 0.422, 0.027, (j - 1) * 0.792, 2.1, 0, 'paint', '#8fa5aa'),
  ),
  ...repeat(4, (j) =>
    box(0.031, 2.55, 0.069, (j - 1.5) * 0.789, 0, 0, 'steel', dark),
  ),
  ...[0, 2.07, 2.514].map((y) =>
    box(2.4, 0.036, 0.069, 0, y, 0, 'steel', dark),
  ),
]
const blind = [
  box(1.6, 0.063, 0.08, 0, 0.435, 0, 'walnut', '#69482f', 0.007),
  ...repeat(26, (j) =>
    box(
      1.56,
      0.014,
      0.025,
      0,
      0.037 + 0.0155 * j,
      0,
      'walnut',
      j % 2 ? '#875b37' : '#966640',
      0.004,
    ),
  ),
  ...both((k) => [
    box(0.017, 0.425, 0.009, k * 0.588, 0.03, 0.016, 'fabric', '#51301b'),
  ]),
  box(1.59, 0.055, 0.059, 0, 0, 0, 'walnut', '#5a361f', 0.02),
]
const track = [
  box(0.032, 0.028, 2.4, 0, 0.172, 0, 'steel', dark),
  ...[-0.96, 0, 0.96].flatMap((z) => [
    rod(0.024, 0.053, 0, 0.12, z, dark),
    rod(0.083, 0.115, 0, 0.008, z, ivory),
    rod(0.076, 0.01, 0, 0, z, dark),
    rod(0.058, 0.006, 0, 0, z, '#fff2c8'),
  ]),
]
const fan = [
  box(0.4, 0.4, 0.049, 0, 0, 0, 'paint', '#d8d4c9', 0.015),
  {
    shape: 'sphere',
    size: [0.345, 0.345, 0.034],
    at: [0, 0.0275, 0.016],
    material: 'steel',
    color: dark,
  } as Part,
  ...repeat(16, (i) =>
    box(
      0.36,
      0.009,
      0.026,
      0,
      0.038 + i * 0.021,
      0.039,
      'steel',
      '#bfc1b9',
      0.004,
    ),
  ),
  ...both((k) => [
    box(0.022, 0.367, 0.025, 0.18 * k, 0.016, 0.037, 'paint', ivory, 0.005),
  ]),
]
const parts: Record<string, Part[]> = {
  guestChair: chair,
  sinkUnit: sink,
  basinUnit: vanity,
  frostScreen: screen,
  bambooBlind: blind,
  spotTrack: track,
  extractor: fan,
}
export function fixture(key: string): Recipe | undefined {
  if (!Object.hasOwn(parts, key)) return
  return { id: 'custom_' + key.toLowerCase(), name: key, parts: parts[key] }
}
