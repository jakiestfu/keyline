# Device geometry

- Use a single 3D model for all device views. Cropping, label layout, front stroke visibility and interaction must never select different artwork or retessellate on release.
- Check manufacturer references and redistribution permissions before adding geometry. Record measured dimensions, approximations, licenses and attribution in MESHES.md.
- Use [Sculta](https://github.com/wrong-nebula/sculta) for newly modeled solids. Keep reproducible source and conversion scripts under `scripts/models/`, validate with `sculta eval --strict`, and ship only compact geometry. For the shared D-pad, run `node scripts/models/rocker.mjs` with Sculta 0.4.7 on PATH.
- Verify front, oblique and rear projections, inputs and occlusion. Compare a held frame with the released frame at the same pose. Inspect rendered samples before refreshing snapshots.
