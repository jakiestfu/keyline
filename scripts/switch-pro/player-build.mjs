import { build } from 'esbuild'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
const { outputFiles } = await build({
  entryPoints: ['scripts/switch-pro/player.mjs'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'none',
})
const page = `<!doctype html><html lang="en"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Switch Pro · Motion study</title>
<style>
*{box-sizing:border-box}
body{margin:0;color:#121212;background:#faf9f5;font:500 15px/1.4 system-ui,sans-serif}
#app{max-width:1560px;margin:auto;padding:12px 3vw;min-height:100svh;display:flex;flex-direction:column;justify-content:center}
nav,footer{display:flex;align-items:center;gap:12px;min-height:60px}
nav{justify-content:center;border-bottom:1px solid #12121224}
footer{border-top:1px solid #12121224}
button{background:none;border:0;padding:9px 15px;font:inherit;cursor:pointer;color:inherit;border-radius:9px}
button:hover{background:#edece7}
button[aria-pressed=true],#play{background:#121212;color:#faf9f5}
#play{min-width:82px}
main{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}
main:active{cursor:grabbing}
svg{width:min(100%,calc((100svh - 160px)*16/9));aspect-ratio:16/9;height:auto;display:block;margin:auto;overflow:hidden}
:focus-visible{outline:2px solid #121212;outline-offset:3px}input{accent-color:#121212;min-width:40px;flex:1;cursor:pointer}
#hint{font-size:14px;margin-left:10px}
@media(max-width:650px){nav,footer{gap:4px;flex-wrap:wrap}button{font-size:13px;padding:9px 10px}#hint{width:100%;text-align:center;margin:8px 0}footer{padding-top:12px}}
</style>
<div id="app"><nav aria-label="Motion"></nav>
<main aria-label="Switch Pro 3D preview"></main>
<footer><button id="play">Play</button><input type="range" aria-label="Playback position" min="0" max="10" step=".001"><span id="hint"></span></footer></div>
<!-- ${readFileSync('packages/core/MODEL-LICENSE.txt', 'utf8')} -->
<script>${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></html>`
for (const dir of ['artifacts/switch-pro', 'apps/site/public/downloads']) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/switch-pro.html', page)
}
