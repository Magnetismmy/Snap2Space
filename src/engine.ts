import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { buildRoom } from './surfaces'
import { furniture } from './furniture'
import { item, presets } from './catalog'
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
  scene = new T.Scene()
  sun = lighting(this.scene)
  orbit = new T.OrthographicCamera(-6, 6, 5, -5, 0.01, 500)
  walk = new T.PerspectiveCamera(68, 1, 0.025, 500)
  controls: OrbitControls
  shell?: ReturnType<typeof buildRoom>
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
    this.sun.shadow.radius = 3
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
      for (const name of ['light', 'chair', 'vintage'])
        this.load(name + '.glb', true)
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
    new GLTFLoader(manager).load(
      url,
      (result) => {
        if (['chair.glb', 'vintage.glb'].includes(url))
          result.scene.traverse((o) => {
            if (
              o instanceof T.Mesh &&
              o.material instanceof T.MeshStandardMaterial
            ) {
              const m = o.material
              if (m.metalness > 0.4) {
                m.metalness = 0.27
                m.color.lerp(new T.Color('#897d6b'), 0.19)
              } else if (m.color.r > m.color.g * 1.4) m.color.set('#a95431')
            }
          })
        models.set(url, result.scene)
        this.waiting.delete(url)
        if (builtIn && this.waiting.size === 0) this.thumbs()
        if (this.data)
          this.update(this.data, this.active, this.mode, this.assets)
      },
      undefined,
      () => {
        failed.add(url)
        if (!builtIn) this.notify('模型读取失败，已显示预制组件')
      },
    )
  }
  thumbs() {
    const r = this.renderer,
      old = r.getPixelRatio(),
      s = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 40)
    const urls: Record<string, string> = {}
    lighting(s)
    r.setPixelRatio(1)
    r.setSize(220, 172, false)
    for (const key of Object.keys(presets)) {
      const i = item(key),
        [w, h, d] = i.sizeWHD,
        g = furniture(
          i,
          undefined,
          models.get(
            key === 'light'
              ? 'light.glb'
              : key === 'barberChair'
                ? 'chair.glb'
                : key === 'vintage'
                  ? 'vintage.glb'
                  : '',
          ),
        )
      s.add(g)
      camera.position.set(3, 2.2 + h / 2, 5)
      camera.lookAt(0, h / 2, 0)
      camera.zoom = 1.69 / Math.max(h + 0.31 * d, (w + 0.48 * d) * 0.78)
      camera.updateProjectionMatrix()
      r.render(s, camera)
      urls[key] = r.domElement.toDataURL('image/webp', 0.92)
      s.remove(g)
    }
    this.thumbnails(urls)
    r.setPixelRatio(old)
    this.resize()
  }
  update(s: Scene, id: string, mode: Mode, assets: Map<string, string>) {
    const reset =
      this.data?.roomId !== s.roomId || this.data?.variantId !== s.variantId
    const enter = mode === 'walk' && this.mode !== 'walk'
    this.data = s
    this.mode = mode
    this.active = id
    this.assets = assets
    this.controls.enabled = mode === 'orbit' && !this.pointer?.id
    if (this.shell) {
      this.shell.group.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o.userData.own) o.geometry.dispose()
          if (o.userData.disposable) o.material.dispose()
        }
      })
      this.scene.remove(this.shell.group)
    }
    this.shell = buildRoom(s, assets, id)
    this.scene.add(this.shell.group)
    this.objects.traverse((o) => {
      if (o instanceof T.BoxHelper) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.objects.clear()
    for (const i of s.items) {
      const url = i.model
        ? assets.get(i.model)
        : i.prefab === 'light'
          ? 'light.glb'
          : i.prefab === 'barberChair'
            ? 'chair.glb'
            : i.prefab === 'vintage'
              ? 'vintage.glb'
              : undefined
      if (url) this.load(url)
      const g = furniture(
        i,
        s.materials.find((m) => m.id === i.material)?.color,
        url ? models.get(url) : undefined,
      )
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
    const { cx, cz, w, d } = this.shell.b,
      size = Math.max(w, d, 4)
    this.sun.position.set(cx - size * 0.56, size * 1.1, cz + size * 0.52)
    this.sun.target.position.set(cx, 0, cz)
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
  home() {
    if (!this.data) return
    const { cx, cz, w, d } = stats(this.data),
      h = this.data.room.heightM,
      e = edges(this.data)
    this.controls.target.set(cx, h * 0.36, cz)
    this.orbit.position
      .copy(this.controls.target)
      .add(new T.Vector3(0.6, 0.78, 1).multiplyScalar(Math.max(w, d) * 2))
    this.orbit.zoom = 1
    this.controls.update()
    let start: Point = [cx, cz + d * 0.32]
    if (!inside(start, e))
      start = add(add(e[0].a, e[0].u, e[0].len * 0.5), e[0].n, 0.15)
    this.walk.position.set(start[0], Math.min(1.57, h * 0.78), start[1])
    this.walk.rotation.set(-0.09, 0, 0)
    this.walk.fov = 68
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
    const b = stats(this.data),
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
    if (p.drag) {
      this.commit(p.drag)
      this.select(p.id)
    } else if (Math.hypot(p.x - ev.clientX, p.y - ev.clientY) < 5)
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
        if (inside(p, e) || door) pos.copy(next)
      }
      this.dirty = true
    }
    if (this.dirty && this.mode !== 'plan') this.draw()
  }
  draw() {
    if (!this.shell) return
    const view = this.camera.getWorldDirection(new T.Vector3())
    this.shell.ceiling.visible = this.mode === 'walk'
    for (const { e, wall, cut } of this.shell.walls) {
      wall.visible =
        this.mode === 'walk' || e.n[0] * view.x + e.n[1] * view.z < 0.01
      cut.visible = !wall.visible
    }
    this.renderer.render(this.scene, this.camera)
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
