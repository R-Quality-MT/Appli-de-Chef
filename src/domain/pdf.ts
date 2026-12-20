import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { categories, norm, type Recipe } from './model'

export type Card = {
  name: string
  date: string
  description: string
  dishes: { name: string; category: Recipe['category']; description: string }[]
}
const groups = [
  'Apéritif et boissons',
  'Entrées',
  'Plats',
  'Accompagnements',
  'Fromages',
  'Desserts',
  'Autres',
]
const W = 595.28,
  H = 841.89,
  middle = W / 2,
  bottom = 750
const green = '#193f33',
  clay = '#a44226',
  paper = '#fffcf2',
  grey = '#495e51',
  line = '#aebbac'
function color(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}
async function resource(path: string) {
  const response = await fetch('/' + path)
  if (!response.ok) throw Error()
  return response.arrayBuffer()
}
export async function makeCard(card: Card) {
  const pdf = await PDFDocument.create()
  pdf.setLanguage('fr-FR')
  pdf.setTitle(card.name)
  pdf.setCreator('Toque Toque')
  pdf.registerFontkit(fontkit)
  const [sans, serif, png] = await Promise.all(
    ['dm-sans.ttf', 'fraunces.ttf', 'icon-192.png'].map(resource),
  )
  const [body, title, logo] = await Promise.all([
    pdf.embedFont(sans, { subset: true }),
    pdf.embedFont(serif, { subset: true }),
    pdf.embedPng(png),
  ])
  const pages: string[] = []
  const icon = new Image()
  icon.src = '/icon-192.png'
  await Promise.all([
    icon.decode(),
    document.fonts.load('500 16px DM'),
    document.fonts.load('500 16px Fraunces'),
  ])
  // La maquette et le PDF partagent les mêmes mesures typographiques et les mêmes sauts de page.
  const fonts = { body, title }
  const sets = { body: new Set(body.getCharacterSet()), title: new Set(title.getCharacterSet()) }
  type Face = keyof typeof fonts
  let fallback = false
  function wrap(value: string, face: Face, size: number, max = 438) {
    const text = Array.from(value.normalize('NFC').trim().replace(/\s+/gu, ' '), (char) => {
      if (sets[face].has(char.codePointAt(0)!)) return char
      fallback = true
      return '?'
    }).join('')
    const result: string[] = []
    const fits = (s: string) => fonts[face].widthOfTextAtSize(s, size) <= max
    let row = ''
    for (const word of text.split(' ')) {
      const candidate = row ? row + ' ' + word : word
      if (fits(candidate)) {
        row = candidate
        continue
      }
      if (row) result.push(row)
      row = ''
      for (const ch of word) {
        if (!fits(row + ch)) {
          result.push(row)
          row = ''
        }
        row += ch
      }
    }
    if (row) result.push(row)
    return result
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * 2)
  canvas.height = Math.ceil(H * 2)
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  let page = pdf.addPage([W, H]),
    y = 0
  function text(value: string, pos: number, size: number, face: Face = 'body', ink = green) {
    const font = fonts[face]
    page.drawText(value, {
      x: middle - font.widthOfTextAtSize(value, size) / 2,
      y: H - pos,
      size,
      font,
      color: color(ink),
    })
    ctx.fillStyle = ink
    ctx.font = '500 ' + size + 'px ' + (face === 'body' ? 'DM' : 'Fraunces')
    ctx.textAlign = 'center'
    ctx.fillText(value, middle, pos)
  }
  function rule(x: number, top: number, end: number, base: number, ink = line, weight = 0.65) {
    page.drawLine({
      start: { x, y: H - top },
      end: { x: end, y: H - base },
      color: color(ink),
      thickness: weight,
    })
    ctx.strokeStyle = ink
    ctx.lineWidth = weight
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(end, base)
    ctx.stroke()
  }
  function ornament(top: number) {
    for (const side of [-1, 1]) {
      rule(middle + side * 15, top, middle + side * 64, top)
      for (const h of [-4, 4]) rule(middle, top + h, middle + side * 7, top, clay, 1)
    }
  }
  function start(first: boolean) {
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: color(paper) })
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, W, H)
    for (const x of [32, W - 32]) rule(x, 32, x, H - 32)
    for (const top of [32, H - 32]) rule(32, top, W - 32, top)
    for (const x of [38, W - 38])
      for (const top of [38, H - 38]) {
        rule(x, top, x + (x < middle ? 18 : -18), top, clay, 1.2)
        rule(x, top, x, top + (top < H / 2 ? 18 : -18), clay, 1.2)
      }
    if (first) {
      page.drawImage(logo, { x: middle - 18, y: H - 93, width: 36, height: 36 })
      ctx.drawImage(icon, middle - 18, 57, 36, 36)
      text('T O Q U E   T O Q U E', 113, 9)
      y = 135
    } else {
      text('T O Q U E   T O Q U E', 68, 9)
      ornament(86)
      y = 100
    }
  }
  function finish(more = false) {
    ornament(769)
    text('Bon appétit', 793, 13, 'title', clay)
    const n = pdf.getPageCount()
    if (n > 1 || more) text('· ' + n + ' ·', 49, 8, 'body', grey)
    pages.push(canvas.toDataURL('image/png'))
  }
  start(true)
  const titleSize = card.name.length > 48 ? 25 : 32
  for (const row of wrap(card.name, 'title', titleSize, 464)) {
    text(row, y + titleSize, titleSize, 'title')
    y += titleSize * 1.17
  }
  if (card.date) {
    text(
      new Date(card.date + 'T12:00').toLocaleDateString('fr-FR', { dateStyle: 'long' }),
      y + 22,
      13,
      'body',
      clay,
    )
    y += 26
  }
  if (card.description.trim()) {
    y += 12
    for (const row of wrap(card.description, 'body', 11.5, 403)) {
      text(row, y + 12, 11.5, 'body', grey)
      y += 16
    }
  }
  y += 23
  ornament(y)
  y += 6
  const rows = groups.flatMap((heading, index) =>
    card.dishes
      .filter((d) => Math.max(0, categories.indexOf(d.category) - 1) === index)
      .map((d, j) => ({
        heading,
        first: !j,
        names: wrap(d.name, 'title', 17, 465),
        details: wrap(d.description, 'body', 11),
      })),
  )
  const height = (r: (typeof rows)[number]) => r.names.length * 22 + r.details.length * 15 + 10
  const total = rows.reduce((n, r) => n + height(r) + (r.first ? 42 : 0), 0)
  const gap = Math.min(34, Math.max(0, (bottom - y - total) / (rows.length + 2)))
  y += gap
  for (const row of rows) {
    const split = y + height(row) + (row.first ? 42 : 0) + gap > bottom
    if (split) {
      finish(true)
      page = pdf.addPage([W, H])
      start(false)
    }
    if (row.first || split) {
      y += gap + 25
      text(row.heading.toLocaleUpperCase('fr-FR'), y, 10.5, 'body', clay)
      y += 17
    } else y += gap
    for (const name of row.names) {
      text(name, y + 16, 17, 'title')
      y += 22
    }
    for (const detail of row.details) {
      text(detail, y + 11, 11, 'body', grey)
      y += 15
    }
    y += 10
  }
  finish()
  const file = new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' })
  const slug = norm(card.name)
    .replaceAll('œ', 'oe')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .replace(/^.|-./g, (c) => c.toUpperCase())
    .replaceAll('-De-', '-de-')
  const filename = ['Toque-Toque', slug || 'Menu', card.date].filter(Boolean).join('-') + '.pdf'
  return { file, pages, filename, fallback }
}
