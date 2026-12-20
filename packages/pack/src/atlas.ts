export type Frame = { page: number; x: number; y: number; width: number; height: number }
type Tile = Frame & { svg: string }
export type Sheet = { width: number; height: number; tiles: Tile[] }

// Top-left coordinates, two transparent pixels around each frame for linear filtering.
export function layout(sources: string[], scale: number) {
  const limit = 2048,
    gutter = 2
  const frames: Frame[] = []
  const sheets: Sheet[] = []
  const tiles = sources.map((svg, index) => {
    const [, , w, h] = svg
      .match(/viewBox="([^"]+)"/)![1]
      .split(' ')
      .map(Number)
    const ratio = Math.min(scale, (limit - 2 * gutter) / Math.max(w, h))
    return { svg, index, width: Math.ceil(w * ratio), height: Math.ceil(h * ratio) }
  })
  let x = gutter,
    y = gutter,
    row = 0
  for (const { svg, index, width, height } of tiles.sort((a, b) => b.height - a.height)) {
    if (x + width + gutter > limit) {
      y += row + 2 * gutter
      x = gutter
      row = 0
    }
    if (!sheets.length || y + height + gutter > limit) {
      x = y = gutter
      row = 0
      sheets.push({ width: 0, height: 0, tiles: [] })
    }
    const page = sheets.length - 1
    const sheet = sheets[page]
    frames[index] = { page, x, y, width, height }
    sheet.tiles.push({ ...frames[index], svg })
    x += width + 2 * gutter
    row = Math.max(row, height)
    sheet.width = Math.max(sheet.width, x - gutter)
    sheet.height = Math.max(sheet.height, y + height + gutter)
  }
  return { frames, sheets }
}

// Self-contained so Node can run the identical rasterizer with page.evaluate.
export async function rasterize({ sheet, font }: { sheet: Sheet; font: string }) {
  const canvas = document.createElement('canvas')
  canvas.width = sheet.width
  canvas.height = sheet.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  const style =
    '<style>@font-face{font-family:"Inter Variable";font-weight:100 900;src:url(' + font + ')}</style>'
  for (const { svg, x, y, width, height } of sheet.tiles) {
    const image = new Image()
    const source = svg.replace(
      /^<svg[^>]*>/,
      (root) =>
        root.replace(/ width="[^"]+"/, '').slice(0, -1) +
        ' width="' +
        width +
        '" height="' +
        height +
        '">' +
        style,
    )
    const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
    try {
      image.src = url
      await image.decode()
      ctx.drawImage(image, x, y, width, height)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const output = canvas.toDataURL('image/png')
  if (!output.startsWith('data:image/png;base64,')) throw Error('Could not encode texture')
  return output.split(',')[1]
}
