# Sculta models

Metric, Z-up source files. Sculta 0.4.6 exports Y-up glTF.
Run from the repository root in PowerShell.

```powershell
Get-Content models/barber.pipe -Raw | sculta.cmd eval --strict --scene --out public/chair.glb
Get-Content models/chair.pipe -Raw | sculta.cmd eval --strict --scene --out public/vintage.glb
Get-Content models/light.pipe -Raw | sculta.cmd eval --strict --scene --out public/light.glb
```

The vintage chair source was generated with OpenCode MiniMax M4. The ribbed chair adapts the hydraulic assembly and uses a separate seat, back, arm and footrest design. Other furniture is built at runtime in src/furniture.ts. Sculta is optional for development and unnecessary for viewing.
