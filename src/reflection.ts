import * as T from 'three'

// A single small planar pass, shared by coplanar salon mirrors. Different
// walls use the environment map, so adding mirrors never adds recursive passes.
export class Reflection {
  private target?: T.WebGLRenderTarget
  private material?: T.ShaderMaterial
  private camera = new T.PerspectiveCamera()
  draw(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    view: T.PerspectiveCamera,
    objects: T.Group,
  ) {
    const mirrors: T.Mesh[] = []
    objects.traverse((m) => {
      if (m instanceof T.Mesh && m.userData.mirror) mirrors.push(m)
    })
    if (!mirrors.length) return
    view.updateMatrixWorld()
    objects.updateMatrixWorld()
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(
        view.projectionMatrix,
        view.matrixWorldInverse,
      ),
    )
    const panels = mirrors
      .map((mesh) => {
        const n = new T.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld)
        const pos = new T.Vector3(0, 0, mesh.userData.mirrorFaceZ ?? 0.035)
          .applyMatrix4(mesh.matrixWorld)
        return { mesh, n, pos, distance: pos.distanceTo(view.position) }
      })
      .filter(
        (m) =>
          frustum.intersectsObject(m.mesh) &&
          m.pos.clone().sub(view.position).dot(m.n) < -0.01,
      )
      .sort((a, b) => a.distance - b.distance)
    if (!panels.length) return
    const { pos, n } = panels[0],
      cam = this.camera
    const group = panels.filter(
      (p) =>
        p.n.dot(n) > 0.99999 && Math.abs(n.dot(p.pos.clone().sub(pos))) < 0.006,
    )
    cam.copy(view)
    cam.position.sub(pos).reflect(n).add(pos)
    cam.up.set(0, 1, 0).applyQuaternion(view.quaternion).reflect(n)
    cam.lookAt(
      view.getWorldDirection(new T.Vector3()).reflect(n).add(cam.position),
    )
    cam.updateMatrixWorld()
    if (!this.target) {
      this.target = new T.WebGLRenderTarget(512, 512, { type: T.HalfFloatType })
      this.material = new T.ShaderMaterial({
        uniforms: { reflection: { value: this.target.texture } },
        vertexShader: `varying vec4 screen;
    void main(){ screen=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=screen; }`,
        fragmentShader: `uniform sampler2D reflection;varying vec4 screen;
    void main(){
      vec2 uv=.5+screen.xy/screen.w*vec2(-.5,.5);
      vec4 reflected=texture2D(reflection,uv);
      gl_FragColor=vec4(reflected.rgb*vec3(.80,.86,.84)+.04,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
      })
    }
    const old = renderer.getRenderTarget(),
      planes = renderer.clippingPlanes
    for (const p of group) p.mesh.visible = false
    try {
      renderer.clippingPlanes = [
        new T.Plane().setFromNormalAndCoplanarPoint(n, pos),
      ]
      renderer.setRenderTarget(this.target)
      renderer.render(scene, cam)
    } finally {
      renderer.setRenderTarget(old)
      renderer.clippingPlanes = planes
      for (const p of group) p.mesh.visible = true
    }
    const originals = group.map((p) => p.mesh.material)
    group.forEach((p) => {
      p.mesh.material = this.material!
    })
    return () =>
      group.forEach((p, i) => {
        p.mesh.material = originals[i]
      })
  }
}
