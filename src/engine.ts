import * as T from 'three'
import { gunzipSync } from 'fflate'
import { QualityPass } from './quality'
const files: Record<string, string> = {
  light: 'light.glb',
  vintage: 'vintage.glb',
  barberChair: 'chair.glb',
  velvet: 'velvet.mesh',
  shellSeat: 'shellSeat.mesh',
}
import type { Swing } from './door'
import { Reflection } from './reflection'
import { defaults, RoomLights, lampColor, type LightSettings } from './lighting'
import { leatherUV, textured } from './finishes'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { buildRoom } from './surfaces'
import { bounds, bridges, walkArea } from './layout'
import { box } from './furniture'
import { furniture } from './furniture'
import { item, presets, library } from './catalog'
import {
  edges,
  round,
  stats,
  inside,
  moveWall,
  validate,
  locks,
  rad,
  diff,
  add,
  dot,
  type Scene,
  type Point,
} from './core'

export type Mode = 'orbit' | 'walk' | 'plan'
function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff8f1, 0xffe6ce, 1.85))
  const sun = new T.DirectionalLight(0xfff2d8, 2.15)
  sun.position.set(-4, 8, 4)
  scene.add(sun, sun.target)
  const fill = new T.DirectionalLight(0xfffaff, 0.57)
  fill.position.set(5, 3, -4)
  scene.add(fill)
  return sun
}
const models = new Map<string, T.Object3D>(),
  failed = new Set<string>()
export class Engine {
  renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  })
  contactQuality() {
    this.objects.traverse((o) => {
      if (o.userData.tightContact) o.visible = !!this.quality
    })
    if (!this.data) return
    const v = this.temporary || this.data.lighting || defaults
    this.lights.apply(v, this.renderer)
    if (this.quality) this.bounce(this.data)
  }
  bounce(s: Scene) {
    const floor = s.materials.find((m) => m.id === s.room.floor)!
    const ambient = this.lights.ambient
    ambient.groundColor.lerp(new T.Color(floor.color), 0.32)
    ambient.intensity *= 1.08
  }
  scene = new T.Scene()
  quality?: QualityPass
  temporary?: LightSettings
  readOnly = false
  setQuality(enabled: boolean) {
    if (enabled && !this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.notify('设备不支持高画质浮点缓冲，已保留标准画质')
      return false
    }
    if (enabled) this.quality ??= new QualityPass()
    else {
      this.quality?.dispose()
      this.quality = undefined
    }
    this.contactQuality()
    this.dirty = true
    return enabled
  }
  reflection = new Reflection()
  bulbs = new Set<T.MeshStandardMaterial>()
  lights = new RoomLights(this.scene)
  sun = this.lights.sun
  orbit = new T.OrthographicCamera(-6, 6, 5, -5, 0.01, 500)
  walk = new T.PerspectiveCamera(68, 1, 0.025, 500)
  controls: OrbitControls
  shell?: ReturnType<typeof buildRoom>
  shells: ReturnType<typeof buildRoom>[] = []
  assembly?: Scene[]
  lastAssembly?: Scene[]
  canWalk?: (p: Point) => boolean
  walkingRoom = 0
  onRoomChange?: (index: number) => void
  reportRoom(index: number) {
    if (index < 0 || this.walkingRoom === index) return
    this.walkingRoom = index
    this.onRoomChange?.(index)
  }
  frame() {
    return this.assembly ? bounds(this.assembly) : stats(this.data)
  }
  startAt(s: Scene) {
    const b = stats(s),
      e = edges(s)
    let p: Point = [b.cx, b.cz]
    if (!inside(p, e)) p = add(add(e[0].a, e[0].u, e[0].len / 2), e[0].n, 0.16)
    this.walk.position.set(p[0], Math.min(1.57, s.room.heightM * 0.78), p[1])
    if (this.assembly) this.reportRoom(this.assembly.indexOf(s))
    this.dirty = true
  }
  objects = new T.Group()
  mode: Mode = 'orbit'
  active = ''
  data!: Scene
  keys = new Set<string>()
  dirty = true
  zoom = 1
  pointer?: {
    x: number
    y: number
    id: string
    axis: string
    door?: Swing
    start: T.Vector3
    plane: T.Plane
    scene: Scene
    yaw: number
    pitch: number
    drag?: Scene
  }
  assets = new Map<string, string>()
  waiting = new Set<string>()
  observer: ResizeObserver
  constructor(
    public canvasHost: HTMLElement,
    public select: (id: string) => void,
    public commit: (s: Scene) => void,
    public notify: (s: string) => void,
    public thumbnails: (images: Record<string, string>) => void,
  ) {
    const r = this.renderer,
      c = r.domElement
    r.setPixelRatio(Math.min(2, devicePixelRatio))
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.03
    canvasHost.append(c)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.normalBias = 0.017
    this.sun.shadow.bias = -0.00015
    this.sun.shadow.radius = 4
    this.sun.shadow.autoUpdate = false
    this.scene.add(this.objects)
    c.addEventListener('pointerdown', this.down, true)
    this.controls = new OrbitControls(this.orbit, c)
    this.controls.maxPolarAngle = Math.PI * 0.485
    this.controls.minZoom = 0.22
    this.controls.maxZoom = 9
    this.controls.addEventListener('change', () => {
      this.dirty = true
    })
    c.addEventListener('pointermove', this.move)
    c.addEventListener('pointerup', this.up)
    c.addEventListener('pointercancel', this.up)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvasHost)
    window.addEventListener('keydown', this.key)
    window.addEventListener('keyup', this.key)
    window.addEventListener('blur', () => this.keys.clear())
    this.walk.rotation.order = 'YXZ'
    window.addEventListener('s2s-texture', () => {
      this.dirty = true
    })
    if (import.meta.env.DEV && location.search === '?bake') {
      for (const name of Object.values(files)) this.load(name, true)
    } else
      this.thumbnails(
        Object.fromEntries(
          Object.keys(presets).map((k) => [k, 'thumbs/' + k + '.webp']),
        ),
      )
    requestAnimationFrame(this.loop)
  }
  load(url: string, builtIn = false) {
    if (this.waiting.has(url) || models.has(url) || failed.has(url)) return
    this.waiting.add(url)
    const manager = new T.LoadingManager()
    manager.setURLModifier((p) => {
      if (p === url || p.startsWith('data:') || p.startsWith('blob:')) return p
      throw Error('外部模型须内嵌资源')
    })
    const loader = new GLTFLoader(manager)
    const request = url.endsWith('.mesh')
      ? fetch(url).then(async (res) => {
          if (!res.ok) throw Error('Missing seating asset')
          const bytes = gunzipSync(new Uint8Array(await res.arrayBuffer()))
          return loader.parseAsync(bytes.slice().buffer as ArrayBuffer, '')
        })
      : loader.loadAsync(url)
    request
      .then((result) => {
        if (url.endsWith('.mesh'))
          result.scene.traverse((o) => {
            if (!(o instanceof T.Mesh)) return
            if (o.name.includes('fabric')) {
              leatherUV(o.geometry)
              o.userData.cloth = true
              o.material = textured(
                'cloth',
                url === 'velvet.mesh' ? '#606e65' : '#c28451',
              )
            } else if (o.name.includes('wood')) {
              leatherUV(o.geometry)
              o.material = textured('timber', '#563728')
            } else
              o.material = new T.MeshStandardMaterial({
                metalness: 0.86,
                roughness: 0.28,
                color: o.name.includes('feet') ? '#302d2b' : '#b28d53',
              })
          })
        if (['chair.glb', 'vintage.glb'].includes(url))
          result.scene.traverse((o) => {
            if (
              o instanceof T.Mesh &&
              o.material instanceof T.MeshStandardMaterial
            ) {
              const m = o.material
              if (m.metalness > 0.4) {
                m.metalness = 0.83
                m.roughness = 0.29
                m.color.lerp(new T.Color('#897d6b'), 0.19)
              } else if (m.color.r > m.color.g * 1.4) {
                leatherUV(o.geometry)
                o.material = textured(
                  'leather',
                  url === 'chair.glb' ? '#a65334' : '#8e472e',
                )
                o.userData.upholstery = true
              }
            }
          })
        models.set(url, result.scene)
        this.waiting.delete(url)
        if (builtIn && this.waiting.size === 0) this.thumbs()
        if (this.data)
          this.update(this.data, this.active, this.mode, this.assets)
      })
      .catch(() => {
        this.waiting.delete(url)
        failed.add(url)
        if (!builtIn) this.notify('模型读取失败，已显示预制组件')
      })
  }
  recipeKey = '[]'
  thumbs(custom?: Scene) {
    const r = this.renderer,
      old = r.getPixelRatio(),
      s = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 40)
    const urls: Record<string, string> = custom
      ? Object.fromEntries(
          Object.keys(presets).map((k) => [k, 'thumbs/' + k + '.webp']),
        )
      : {}
    lighting(s)
    s.environment = this.scene.environment
    r.setPixelRatio(1)
    r.setSize(220, 172, false)
    const catalog = custom ? library(custom) : presets
    for (const key of custom
      ? custom.recipes!.map((r) => r.id)
      : Object.keys(presets)) {
      const i = {
          ...item('cabinet'),
          prefab: key,
          sizeWHD: catalog[key][2],
          baseM: [
            'ceilingDisc',
            'towelRail',
            'spotTrack',
            'extractor',
            'bambooBlind',
            'basinUnit',
          ].includes(key)
            ? 1
            : 0,
        },
        [w, h, d] = i.sizeWHD,
        g = furniture(
          i,
          undefined,
          models.get(files[key]),
          custom?.recipes?.find((r) => r.id === key),
        )
      s.add(g)
      camera.position.set(3, 2.2 + h / 2, 5)
      camera.lookAt(0, h / 2, 0)
      camera.zoom = 1.69 / Math.max(h + 0.31 * d, (w + 0.48 * d) * 0.78)
      if (key === 'spotTrack') camera.zoom = 1.08
      if (key === 'squatPan' || key === 'ceilingDisc' || key === 'toilet') {
        camera.position.set(
          3,
          h / 2 + (key === 'ceilingDisc' ? -3 : key === 'toilet' ? 3.6 : 8),
          5,
        )
        camera.lookAt(0, h / 2, 0)
        camera.zoom = key === 'squatPan' ? 2.46 : key === 'toilet' ? 1.72 : 4.2
      }
      camera.updateProjectionMatrix()
      const exposure = r.toneMappingExposure
      if (key === 'toilet' || key === 'squatPan') r.toneMappingExposure *= 0.57
      r.render(s, camera)
      r.toneMappingExposure = exposure
      urls[key] = r.domElement.toDataURL('image/webp', 0.92)
      s.remove(g)
    }
    this.thumbnails(urls)
    r.setPixelRatio(old)
    this.resize()
  }
  update(s: Scene, id: string, mode: Mode, assets: Map<string, string>) {
    // Sliders preview directly. A committed lighting change keeps the meshes,
    // shadow map and current camera when all geometry is unchanged.
    if (
      this.data &&
      mode === this.mode &&
      id === this.active &&
      assets === this.assets &&
      s !== this.data &&
      s.room === this.data.room &&
      s.openings === this.data.openings &&
      s.items === this.data.items &&
      s.recipes === this.data.recipes &&
      s.materials === this.data.materials
    ) {
      this.data = s
      if (!this.readOnly) this.temporary = undefined
      this.previewLight(s.lighting || defaults)
      return
    }
    const reset =
      this.lastAssembly !== this.assembly ||
      this.data?.roomId !== s.roomId ||
      this.data?.variantId !== s.variantId
    const enter = mode === 'walk' && this.mode !== 'walk'
    this.data = s
    this.lastAssembly = this.assembly
    const recipeKey = JSON.stringify(s.recipes || [])
    if (recipeKey !== this.recipeKey) {
      this.recipeKey = recipeKey
      if (s.recipes?.length) this.thumbs(s)
    }
    this.mode = mode
    this.canvasHost.dataset.mode = mode
    this.active = id
    this.assets = assets
    this.controls.enabled = mode === 'orbit' && !this.pointer?.id
    if (this.shell) {
      this.shell.group.traverse((o) => {
        o.userData.finish?.dispose()
        if (o instanceof T.Mesh) {
          if (o.userData.own) o.geometry.dispose()
          if (o.userData.disposable) o.material.dispose()
        }
      })
      this.scene.remove(this.shell.group)
    }
    this.shell = buildRoom(s, assets, id)
    this.shells = [this.shell]
    this.canWalk = this.assembly ? walkArea(this.assembly) : undefined
    if (this.assembly) {
      for (const extra of this.assembly.slice(1)) {
        const neighbor = buildRoom(extra, assets, '')
        this.shell.group.add(neighbor.group)
        this.shells.push(neighbor)
      }
      for (const bridge of bridges(this.assembly)) {
        const threshold = box(
          this.shell.group,
          bridge.width + 0.12,
          0.03,
          bridge.depth + 0.018,
          '#80664a',
          bridge.center[0],
          -0.014,
          bridge.center[1],
        )
        threshold.rotation.y = -Math.atan2(bridge.u[1], bridge.u[0])
      }
    }
    this.scene.add(this.shell.group)
    this.objects.traverse((o) => {
      if (o instanceof T.BoxHelper) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.objects.clear()
    this.bulbs.clear()
    for (const part of this.assembly || [s])
      for (const i of part.items) {
        const url = i.model ? assets.get(i.model) : files[i.prefab]
        if (url) this.load(url)
        const g = furniture(
          i,
          part.materials.find((m) => m.id === i.material)?.color,
          url ? models.get(url) : undefined,
          part.recipes?.find((r) => r.id === i.prefab),
        )
        if (i.prefab === 'light' && !i.model)
          g.traverse((mesh) => {
            if (
              mesh instanceof T.Mesh &&
              mesh.material instanceof T.MeshStandardMaterial &&
              mesh.material.emissive.r > 0
            )
              this.bulbs.add(mesh.material)
          })
        if (i.prefab === 'canvasArt') g.userData.artAngle = rad(i.yawDeg)
        g.userData.id = i.id
        g.position.set(i.positionXZ[0], i.baseM, i.positionXZ[1])
        g.rotation.y = rad(i.yawDeg)
        this.objects.add(g)
        if (id === i.id) {
          const b = new T.BoxHelper(g, 0xfe681e)
          b.raycast = () => {}
          this.objects.add(b)
        }
      }
    const { cx, cz, w, d } = this.frame(),
      size = Math.max(w, d, 4)
    this.lights.layout(s)
    if (this.assembly) {
      const offset = this.sun.position
        .clone()
        .sub(this.sun.target.position)
        .normalize()
        .multiplyScalar(size * 1.65)
      this.sun.target.position.set(cx, 0, cz)
      this.sun.position.copy(this.sun.target.position).add(offset)
      this.lights.fixtures.forEach((lamp, j) => {
        const r = this.assembly![j % this.assembly!.length],
          b = stats(r)
        lamp.position.set(b.cx, r.room.heightM - 0.3, b.cz)
      })
    }
    if (reset || !this.readOnly) this.temporary = undefined
    this.contactQuality()
    this.previewLight(this.temporary || s.lighting || defaults)
    this.sun.shadow.needsUpdate = true
    Object.assign(this.sun.shadow.camera, {
      left: -size,
      right: size,
      top: size,
      bottom: -size,
      far: size * 5,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    if (reset || enter) this.home()
    this.resize()
  }
  previewLight(v: LightSettings) {
    if (this.readOnly) this.temporary = v
    this.lights.apply(v, this.renderer)
    if (this.quality) this.bounce(this.data)
    const day = Math.min(1, v.day / 95)
    for (const shell of this.shells) {
      shell.shadow.opacity = this.assembly ? 0 : day * 0.105
      for (const pane of shell.glazing) {
        pane.color.set('#1a273d').lerp(new T.Color('#edf5ff'), day)
        pane.opacity = 0.994
        pane.toneMapped = false
      }
    }
    for (const material of this.bulbs) {
      material.emissive.copy(lampColor(v.kelvin))
      material.emissiveIntensity = v.lamps * 0.022
    }
    this.dirty = true
  }
  home() {
    if (!this.data) return
    const { cx, cz, w, d } = this.frame(),
      h = this.data.room.heightM,
      e = edges(this.data)
    this.controls.target.set(cx, h * 0.36, cz)
    this.orbit.position
      .copy(this.controls.target)
      .add(new T.Vector3(0.6, 0.78, 1).multiplyScalar(Math.max(w, d) * 2))
    this.orbit.zoom = this.assembly ? 0.86 : 1
    this.controls.update()
    let start: Point = [cx, cz + d * 0.32]
    if (!inside(start, e))
      start = add(add(e[0].a, e[0].u, e[0].len * 0.5), e[0].n, 0.15)
    this.walk.position.set(start[0], Math.min(1.57, h * 0.78), start[1])
    if (this.assembly) this.startAt(this.data)
    this.walk.rotation.set(-0.09, 0, 0)
    this.walk.fov = 68
    if (
      !this.assembly &&
      this.data.variantId === 'A' &&
      this.data.roomId === 'showcase_hotel'
    ) {
      this.walk.position.set(6.35, 1.57, 9.26)
      this.walk.rotation.set(0.064, -0.108, 0)
      this.walk.fov = 74
    }
    if (
      !this.assembly &&
      this.data.variantId === 'A' &&
      this.data.roomId === 'showcase_gallery'
    ) {
      this.walk.position.set(6.95, 1.57, 7.85)
      this.walk.rotation.set(-0.03, 0.25, 0)
    }
    if (
      !this.assembly &&
      this.data.variantId === 'A' &&
      this.data.roomId === 'showcase_cafe'
    ) {
      this.walk.position.set(6.3, 1.55, 6.37)
      this.walk.rotation.set(-0.09, 0.36, 0)
    }
    this.resize()
  }
  resize() {
    const w = this.canvasHost.clientWidth,
      h = this.canvasHost.clientHeight
    if (!w || !h || !this.data) return
    if (
      this.renderer.domElement.clientWidth !== w ||
      this.renderer.domElement.clientHeight !== h ||
      this.renderer.domElement.width !==
        Math.floor(w * this.renderer.getPixelRatio())
    )
      this.renderer.setSize(w, h)
    const b = this.frame(),
      aspect = w / h,
      half =
        Math.max(
          (b.w * 0.86 + b.d * 0.515 + 0.55) / aspect,
          (b.d * 0.86 + b.w * 0.515) * 0.48 + this.data.room.heightM * 0.9,
        ) * 0.56
    Object.assign(this.orbit, {
      left: -half * aspect,
      right: half * aspect,
      top: half,
      bottom: -half,
    })
    this.orbit.updateProjectionMatrix()
    this.walk.aspect = aspect
    this.walk.updateProjectionMatrix()
    this.dirty = true
  }
  scale(factor: number) {
    if (this.mode === 'walk') {
      this.walk.fov = T.MathUtils.clamp(this.walk.fov / factor, 35, 95)
      this.walk.updateProjectionMatrix()
    } else {
      this.orbit.zoom = T.MathUtils.clamp(this.orbit.zoom * factor, 0.22, 9)
      this.orbit.updateProjectionMatrix()
    }
    this.dirty = true
  }
  get camera() {
    return this.mode === 'walk' ? this.walk : this.orbit
  }
  ray(ev: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect(),
      ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        ((ev.clientX - r.left) / r.width) * 2 - 1,
        1 - ((ev.clientY - r.top) / r.height) * 2,
      ),
      this.camera,
    )
    return ray
  }
  down = (ev: PointerEvent) => {
    if (!this.shell || ev.button !== 0 || !ev.isPrimary) return
    if (this.readOnly && this.mode === 'orbit') return
    const ray = this.ray(ev)
    const hit = ray
      .intersectObjects([this.objects, this.shell.group])
      .find((v) => {
        for (let p: T.Object3D | null = v.object; p; p = p.parent)
          if (!p.visible) return false
        return true
      })
    let obj: T.Object3D | null = hit?.object || null
    while (obj && !obj.userData.id) obj = obj.parent
    const id = obj?.userData.id || '',
      axis = obj?.userData.axis || '',
      s = this.data,
      h = s.openings.find((o) => o.id === id)
    const e = h && edges(s).find((l) => l.wall.id === h.wallId)
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(
      e ? new T.Vector3(e.n[0], 0, e.n[1]) : new T.Vector3(0, 1, 0),
      hit?.point || new T.Vector3(),
    )
    this.pointer = {
      x: ev.clientX,
      y: ev.clientY,
      id,
      axis,
      door: obj?.userData.door,
      start: hit?.point || new T.Vector3(),
      plane,
      scene: s,
      yaw: this.walk.rotation.y,
      pitch: this.walk.rotation.x,
    }
    if (
      this.mode === 'walk' ||
      (id &&
        id !== 'floor' &&
        (id === this.active || s.items.some((i) => i.id === id) || h))
    ) {
      this.controls.enabled = false
      this.renderer.domElement.setPointerCapture(ev.pointerId)
    }
  }
  move = (ev: PointerEvent) => {
    const p = this.pointer
    if (!p || !ev.isPrimary) return
    const dx = ev.clientX - p.x,
      dy = ev.clientY - p.y
    if (this.mode === 'walk') {
      this.walk.rotation.y = p.yaw - dx * 0.005
      this.walk.rotation.x = T.MathUtils.clamp(
        p.pitch - dy * 0.005,
        -1.48,
        1.48,
      )
      this.dirty = true
      return
    }
    if (this.controls.enabled || !p.id || Math.hypot(dx, dy) < 3) return
    const pt = this.ray(ev).ray.intersectPlane(p.plane, new T.Vector3())
    if (!pt) return
    const delta = pt.sub(p.start),
      v: Point = [delta.x, delta.z],
      s = structuredClone(p.scene)
    const i = s.items.find((i) => i.id === p.id),
      h = s.openings.find((h) => h.id === p.id),
      l = edges(s).find((e) => e.wall.id === (h?.wallId || p.id))
    try {
      if (i)
        i.positionXZ = add(i.positionXZ, v).map(
          (x) => Math.round(x * 50) / 50,
        ) as Point
      else if (l && h) {
        const a = dot(v, l.u)
        if (p.axis === 'width') h.widthM = round(h.widthM + 2 * a)
        else if (p.axis === 'height') h.heightM = round(h.heightM + delta.y)
        else {
          h.centerM = round(h.centerM + a)
          if (h.kind === 'window')
            h.sillM = Math.max(0, round(h.sillM + delta.y))
        }
      } else if (l) moveWall(s, l.i, dot(v, l.n))
      else return
      validate(s)
      locks(p.scene, s)
      p.drag = s
      if (i) {
        const g = this.objects.children.find((o) => o.userData.id === i.id)!
        g.position.set(i.positionXZ[0], i.baseM, i.positionXZ[1])
        this.sun.shadow.needsUpdate = true
        for (const h of this.objects.children)
          if (h instanceof T.BoxHelper) h.update()
        this.dirty = true
      } else this.update(s, p.id, 'orbit', this.assets)
    } catch {
      /* retain last valid drag position */
    }
  }
  up = (ev: PointerEvent) => {
    const p = this.pointer
    if (!p || !ev.isPrimary) return
    this.pointer = undefined
    this.controls.enabled = this.mode === 'orbit'
    if (
      this.mode === 'walk' &&
      p.door &&
      ev.type === 'pointerup' &&
      Math.hypot(p.x - ev.clientX, p.y - ev.clientY) < 5
    ) {
      const angle = p.door.next()
      if (this.readOnly || p.door.o.locked) {
        p.door.set(angle)
        this.dirty = true
      } else {
        const s = structuredClone(p.scene)
        const door = s.openings.find((o) => o.id === p.id)
        if (door) {
          door[p.door.field] = angle
          this.commit(s)
          this.select(p.id)
        }
      }
      return
    }
    if (p.drag) {
      this.commit(p.drag)
      this.select(p.id)
    } else if (
      !this.readOnly &&
      Math.hypot(p.x - ev.clientX, p.y - ev.clientY) < 5
    )
      this.select(p.id)
  }
  key = (e: KeyboardEvent) => {
    if (e.type === 'keyup') {
      this.keys.delete(e.code)
      return
    }
    if (
      this.mode !== 'walk' ||
      /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)
    )
      return
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
      ].includes(e.code)
    ) {
      e.preventDefault()
      this.keys.add(e.code)
    }
  }
  time = 0
  loop = (time: number) => {
    requestAnimationFrame(this.loop)
    const dt = Math.min((time - this.time) / 1000, 0.05)
    this.time = time
    if (this.mode === 'walk' && this.keys.size) {
      const on = (a: string, b: string) =>
        Number(this.keys.has(a) || this.keys.has(b))
      const step = new T.Vector3(
        on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
        0,
        on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'),
      )
        .normalize()
        .multiplyScalar(dt * 2.35)
        .applyAxisAngle(new T.Vector3(0, 1, 0), this.walk.rotation.y)
      const pos = this.walk.position,
        e = edges(this.data)
      for (const k of ['x', 'z'] as const) {
        const next = pos.clone()
        next[k] += step[k]
        const p: Point = [next.x, next.z]
        const door = e.some((l) => {
          const q = diff(p, l.a)
          return (
            dot(q, l.n) > -0.45 &&
            dot(q, l.n) < 0.18 &&
            l.holes.some(
              (h) =>
                h.kind === 'door' &&
                Math.abs(dot(q, l.u) - h.centerM) < h.widthM / 2 - 0.08,
            )
          )
        })
        if (this.canWalk) {
          // Substep so a very thin pair of walls cannot be crossed in one frame.
          const count = Math.ceil(Math.abs(step[k]) / 0.012)
          for (let j = 0; j < count; j++) {
            const q = pos.clone()
            q[k] += step[k] / count
            if (!this.canWalk([q.x, q.z])) break
            pos.copy(q)
          }
        } else if (inside(p, e) || door) pos.copy(next)
      }
      if (this.assembly) {
        const i = this.assembly.findIndex((s) =>
          inside([pos.x, pos.z], edges(s)),
        )
        this.reportRoom(i)
      }
      this.dirty = true
    }
    if (this.dirty && this.mode !== 'plan') this.draw()
  }
  draw() {
    if (!this.shell) return
    const view = this.camera.getWorldDirection(new T.Vector3())
    for (const shell of this.shells) {
      shell.ceiling.visible = this.mode === 'walk' && !shell.openSky
      for (const { e, wall, cut } of shell.walls) {
        const visible =
          this.mode === 'walk' || e.n[0] * view.x + e.n[1] * view.z < 0.01
        if (wall.visible !== visible) this.sun.shadow.needsUpdate = true
        wall.visible = visible
        cut.visible = !wall.visible
      }
    }
    for (const obj of this.objects.children) {
      const a = obj.userData.artAngle
      if (a !== undefined)
        obj.visible =
          this.mode === 'walk' ||
          Math.sin(a) * view.x + Math.cos(a) * view.z < 0
    }
    const restore =
      this.mode === 'walk'
        ? this.reflection.draw(
            this.renderer,
            this.scene,
            this.walk,
            this.objects,
          )
        : undefined
    try {
      if (this.quality)
        this.quality.draw(this.renderer, this.scene, this.camera)
      else this.renderer.render(this.scene, this.camera)
    } finally {
      restore?.()
    }
    this.dirty = false
  }
  shot() {
    const r = this.renderer,
      sz = r.getSize(new T.Vector2()),
      ratio = r.getPixelRatio()
    r.setPixelRatio(1)
    r.setSize(2560, Math.round((2560 * sz.y) / sz.x), false)
    this.scene.background = new T.Color('#ecebe6')
    this.draw()
    const url = r.domElement.toDataURL()
    this.scene.background = null
    r.setPixelRatio(ratio)
    this.resize()
    return url
  }
}
