import { paintDistricts } from './province-map.js'
import { divisionLights } from './lights.js'
import { drawFlows, plotFlows } from './flow-map.js'
import { routeLabel } from './flows.js'
import { objective } from './objectives.js'
import { affiliation, contactCamera, frameContact, signalArea, trackLayer } from './signal-map.js'
import symbols from '../assets/symbols.json' with { type: 'json' }
import { record } from './activity.js'
import { ally, embargo, invited, restricted } from './politics.js'
import { pact } from './world.js'
import { drawSupply } from './air-map.js'
import { supply } from './logistics.js'
import {
  WebGLRenderer,
  Scene,
  Mesh,
  PlaneGeometry,
  OrthographicCamera,
  ShaderMaterial,
  Texture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three'
import { feature } from 'topojson-client'
import topo from '../assets/borders.json' with { type: 'json' }
import flags from '../assets/flags.json' with { type: 'json' }
import cameras from '../art/cameras.json' with { type: 'json' }
import daySrc from '../assets/day.jpg'
import nightSrc from '../assets/night.jpg'
import fragmentShader from './planet.glsl'
import { drawLanes, drawBadge, laneCamera, endpoints } from './sea-map.js'
import { icon } from './icons.js'
import { siteCount, jobName } from './construction.js'
import { regions, ids, name, modern as era } from './modern.js'
import { visible, intelligence, color, capital } from './engine.js'

const rad = Math.PI / 180
const { cos, sin, asin, atan, hypot, min, max } = Math
const clamp = (v, a, b) => min(max(v, a), b)
const wrap = (n) => ((((n + 540) % 360) + 360) % 360) - 180
function unit([lon, lat]) {
  const a = lon * rad,
    b = lat * rad
  return [sin(a) * cos(b), sin(b), cos(a) * cos(b)]
}
const shapes = feature(topo, topo.objects.land).features.map((f) => {
  const g = f.geometry,
    polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  return {
    id: f.properties.id,
    rings: polys.flat().map((r) => {
      const verts = Float32Array.from(r.flatMap((pt) => [...unit(pt), ...pt]))
      const center = unit(r[0])
      const radius = r.reduce((n, p) => {
        const v = unit(p)
        return max(n, hypot(...center.map((c, i) => v[i] - c)))
      }, 0)
      return { verts, center, radius }
    }),
  }
})
const tagPos = {
  FRA: [2.2, 46],
  DEU: [10, 50.75],
  GBR: [-2.8, 54.6],
  ITA: [12, 43.3],
  ESP: [-3.2, 39],
  CHE: [8.3, 46.6],
  AUT: [14, 47.5],
  BEL: [4.6, 50.55],
  NLD: [5.35, 52.45],
  PRT: [-8.23, 40.25],
  POL: [19.38, 51.3],
  RUS: [45, 57.5],
  USA: [-99, 39],
  CHN: [105, 35],
}
const seas = [
  ['BAY OF BISCAY', -5.7, 45.2],
  ['MEDITERRANEAN SEA', 6, 39.1],
  ['NORTH SEA', 2.4, 56],
  ['ATLANTIC OCEAN', -33, 24],
  ['PACIFIC OCEAN', -149, 14],
  ['BLACK SEA', 34, 43],
  ['BALTIC SEA', 19, 57],
  ['INDIAN OCEAN', 74, -9],
  ['CARIBBEAN SEA', -75, 15],
  ['ARABIAN SEA', 64, 16],
  ['GULF OF MEXICO', -90, 25],
  ['SOUTH CHINA SEA', 114, 14],
]
function load(src) {
  const image = new Image()
  image.src = src
  return image
}
const glyph = (key, tint) =>
  load(
    'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        icon(key, 18)
          .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
          .replace('currentColor', tint),
      ),
  )
const hammer = glyph('Build', '#ffd373'),
  ship = glyph('Ship', '#d6efff'),
  plane = glyph('Plane', '#ffedfa'),
  truck = glyph('Truck', '#c2ffe8')
const pins = Object.fromEntries(ids.map((id) => [id, load(flags[id])]))
const marks = Object.fromEntries(Object.entries(symbols).map(([k, v]) => [k, load(v.url)]))
const day = load(daySrc),
  night = load(nightSrc)
function planet(canvas) {
  if (!canvas.getContext('webgl2', { alpha: false, antialias: false })) return null
  const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: false })
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const texture = (img) => {
    const t = new Texture(img)
    t.wrapS = RepeatWrapping
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.anisotropy = 4
    t.needsUpdate = true
    return t
  }
  const uniforms = { terrain: { value: texture(day) }, lights: { value: texture(night) } }
  for (const key of ['size', 'pitch', 'normal', 'north', 'east', 'radius', 'focal', 'lit'])
    uniforms[key] = { value: 0 }
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,
  })
  scene.add(new Mesh(new PlaneGeometry(2, 2), mat))
  return (w, h, dpr, props) => {
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))
      renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
    for (const [key, value] of Object.entries(props)) uniforms[key].value = value
    renderer.render(scene, camera)
  }
}

export async function initGlobe({ getState, select, clear, fleet, air, inspectFlow, inspectUnit }) {
  const dots = divisionLights()
  const c = document.querySelector('#map'),
    base = document.querySelector('#earth'),
    ctx = c.getContext('2d')
  await Promise.all([
    day.decode(),
    night.decode(),
    hammer.decode(),
    ship.decode(),
    plane.decode(),
    truck.decode(),
    ...Object.values(marks).map((m) => m.decode()),
    document.fonts.ready,
  ])
  const render = planet(base)
  const tracks = trackLayer(() => schedule())
  let plot,
    activity,
    fitFlow,
    filterOpen = false,
    filters,
    fitContact = false,
    beforeContact = null
  let w,
    h,
    focal,
    radius,
    tilt,
    north,
    east,
    normal,
    scale,
    view,
    frame,
    refresh = true
  let flat = !render,
    hover = null,
    selected = null,
    mode = 'Political',
    lit = false,
    labels = true,
    units = true,
    lights = true,
    routes = false,
    focus = null,
    naval = false,
    logistics = false,
    politics = false,
    objectives = false,
    ships = []
  let paths = [],
    markers = [],
    boxes = [],
    drag = null,
    pinch = null
  const touches = new Map()
  const stats = document.querySelector('#coords'),
    tip = document.querySelector('#tip')
  const camera = () => ({ ...view, flat, mode, lit, labels, units, lights, routes })
  function schedule(repaint = false) {
    refresh ||= repaint
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function focusLane(a, b) {
    focus = [a, b]
    view = laneCamera(a, b, w, h, flat)
    schedule(true)
  }
  function center(id, reset = false) {
    if (!regions[id]) return
    const [lon, lat] = regions[id].pos
    view = { lon, lat, alt: reset ? 0.29 : min(view?.alt ?? 0.29, 0.32) }
    if (id === 'FRA' && reset) Object.assign(view, { lon: innerWidth < 720 ? 2.6 : 5, lat: 46 })
    if (reset && ['USA', 'CHN', 'RUS', 'AUS', 'BRA', 'IND'].includes(id)) view.alt = 0.56
    schedule(true)
  }
  function project(v, i = 0) {
    if (flat) {
      const x = wrap(v[i + 3] - view.lon)
      return [w / 2 + x * scale, h / 2 + (view.lat - v[i + 4]) * scale, 1]
    }
    const x = v[i],
      y = v[i + 1],
      z = v[i + 2]
    const e = east[0] * x + east[2] * z,
      n = north[0] * x + north[1] * y + north[2] * z
    const dot = normal[0] * x + normal[1] * y + normal[2] * z
    const behind = dot < 1 / radius
    // Project obscured vertices onto the limb so a distant polygon cannot fold back.
    const ray = behind ? hypot(e, n) * Math.sqrt(radius * radius - 1) : radius - dot
    const depth = sin(tilt) * n + cos(tilt) * ray
    const k = focal / max(0.0001, depth)
    return [w * 0.5 + e * k, h * 0.5 - (n * cos(tilt) - ray * sin(tilt)) * k, dot - 1 / radius]
  }
  function xy(pt) {
    return project([...unit(pt), ...pt])
  }
  // Reuse unit vectors for the provincial outlines at every camera angle.
  const geographic = new WeakMap()
  xy.ring = (ring) => {
    if (!geographic.has(ring)) {
      geographic.set(
        ring,
        Float32Array.from(
          ring.flatMap(([a, b]) => {
            const pt = [a / 1000, b / 1000]
            return [...unit(pt), ...pt]
          }),
        ),
      )
    }
    return geographic.get(ring)
  }
  xy.project = project
  function setup() {
    w = innerWidth
    h = innerHeight
    const dpr = min(2, devicePixelRatio)
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    focal = 1.22 * h
    if ((fitContact && tracks.contact) || fitFlow) {
      const area = signalArea(w, h)
      const subject = fitFlow || tracks.contact
      view = contactCamera(subject, area, h, flat)
      fitFlow = null
      frameContact(subject, area, view, (a, b) => {
        projection()
        return [xy(a), xy(b)]
      })
      fitContact = false
    }
    projection()
    function projection() {
      radius = 1 + view.alt
      tilt = max(0, asin(1 / radius) - atan(0.31 / 1.22))
      if (view.maritime && view.alt > 0.36) tilt *= max(0, 1.36 - view.alt)
      const a = view.lon * rad,
        b = view.lat * rad - asin(clamp(radius * sin(tilt), -1, 1)) + tilt
      normal = [sin(a) * cos(b), sin(b), cos(a) * cos(b)]
      north = [-sin(a) * sin(b), cos(b), -cos(a) * sin(b)]
      east = [cos(a), 0, -sin(a)]
      scale = max(w / 360, h / 180, (focal * rad) / (view.alt * 1.68))
    }
    base.hidden = flat
    if (!flat)
      render(w, h, motion ? 0.65 : min(dpr, 1.5), {
        size: [w, h],
        pitch: tilt,
        normal,
        north,
        east,
        radius,
        focal,
        lit,
      })
    stats.textContent =
      Math.abs(view.lat).toFixed(2) +
      '°' +
      (view.lat >= 0 ? 'N' : 'S') +
      '  ' +
      Math.abs(view.lon).toFixed(2) +
      '°' +
      (view.lon >= 0 ? 'E' : 'W')
    const pxPerKm = flat ? scale / 111 : (focal * cos(tilt)) / (6371 * view.alt)
    const km =
      [10, 25, 50, 100, 200, 500, 1000, 2000, 5000].filter((n) => n * pxPerKm < 94).at(-1) || 10
    document.querySelector('#scale').style.width = km * pxPerKm + 'px'
    document.querySelector('#scale').textContent = km + ' km'
    paths = []
    for (const { id, rings } of shapes) {
      const path = new Path2D()
      let any = false
      for (const { center, radius: r, verts: v } of rings) {
        if (
          !flat &&
          center[0] * normal[0] + center[1] * normal[1] + center[2] * normal[2] + r < 1 / radius
        )
          continue
        const points = []
        let live = false,
          top = Infinity,
          bottom = -Infinity,
          left = Infinity,
          right = -Infinity
        for (let i = 0; i < v.length; i += 5) {
          const [x, y, z] = project(v, i)
          if (z > 0) live = true
          top = min(top, y)
          bottom = max(bottom, y)
          left = min(left, x)
          right = max(right, x)
          points.push(x, y)
        }
        if (!live || top > h || bottom < 0 || left > w || right < 0 || right - left < 0.55) continue
        any = true
        const start = points[0],
          period = 360 * scale
        for (let i = 2; flat && i < points.length; i += 2)
          points[i] -= period * Math.round((points[i] - start) / period)
        for (const offset of flat ? [-period, 0, period] : [0]) {
          path.moveTo(start + offset, points[1])
          for (let i = 2; i < points.length; i += 2) path.lineTo(points[i] + offset, points[i + 1])
          path.closePath()
        }
      }
      if (any) paths.push({ id, path })
    }
  }
  function relief() {
    if (!flat) return
    const length = scale * 360
    ctx.fillStyle = '#020810'
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = lit ? 0.9 : 0.51
    for (const offset of [-length, 0, length])
      ctx.drawImage(
        lit ? day : night,
        w / 2 - (180 + view.lon) * scale + offset,
        h / 2 - (90 - view.lat) * scale,
        length,
        length / 2,
      )
    ctx.globalAlpha = 1
  }
  function draw() {
    frame = null
    if (refresh) {
      setup()
      refresh = false
    }
    ctx.clearRect(0, 0, w, h)
    relief()
    const s = getState()
    const front = new Set(regions[selected ?? capital(s)]?.near ?? [])
    const relations = politics || (mode === 'Relations' && !naval && !logistics)
    const network = logistics || (mode === 'Supply' && !naval && !politics) ? supply(s) : null
    const overlay = relations || !!network
    const unaligned = '#7991a5'
    function diplomaticColor(t) {
      if (t.owner === s.player) return t.unrest ? '#ffc36b' : '#52caff'
      if (!t.owner) return '#425362'
      if (ally(s) === t.owner) return '#4be2aa'
      if (pact(s, s.player, t.owner)) return '#b695ff'
      if (embargo(s, s.player, t.owner) || restricted(s, s.player, t.owner)) return '#fc7056'
      if (invited(s, t.owner)) return '#f5ce7a'
      return unaligned
    }
    const tones = {}
    for (const id of ids) {
      const t = s.map[id]
      tones[id] = relations
        ? diplomaticColor(t)
        : network
          ? t.owner === s.player
            ? network.has(id)
              ? '#44d3a4'
              : '#fc7056'
            : '#485c70'
          : mode === 'Strength'
            ? visible(s, id)
              ? t.units > 8
                ? '#ff6861'
                : t.units >= 5
                  ? '#ffb854'
                  : '#70d7cb'
              : '#526678'
            : mode === 'Economy'
              ? ['#788a97', '#35977d', '#64ca8b', '#d5ee69'][t.buildings.length]
              : color(t.owner || id)
    }
    ctx.lineJoin = 'round'
    for (const { id, path } of paths) {
      const t = s.map[id],
        highlight = id === selected || id === hover,
        own = t.owner === s.player
      const col = tones[id],
        independent = !overlay && !t.owner && mode === 'Political'
      ctx.globalAlpha = highlight
        ? 0.49
        : relations
          ? own || (t.owner && tones[id] !== unaligned)
            ? 0.47
            : t.owner
              ? 0.2
              : 0.07
          : network
            ? own
              ? 0.44
              : 0.1
            : mode === 'Terrain'
              ? 0
              : own
                ? 0.39
                : independent
                  ? 0.21
                  : 0.29
      ctx.fillStyle = col
      ctx.fill(path, 'evenodd')
      if (s.local && !overlay && ['Political', 'Economy', 'Strength', 'Terrain'].includes(mode))
        paintDistricts(ctx, s, id, path, xy, selected, w, h, view.alt, mode === 'Economy')
      ctx.globalAlpha = !overlay && mode === 'Terrain' ? 0.24 : t.owner ? 0.9 : 0.72
      ctx.strokeStyle = col
      ctx.lineWidth = t.owner ? 1.36 : 0.72
      ctx.stroke(path)
    }
    for (const { id, path } of paths) {
      if (
        id !== hover &&
        id !== selected &&
        (s.map[id].owner !== s.player || (!overlay && mode === 'Terrain'))
      )
        continue
      ctx.globalAlpha = 1
      ctx.strokeStyle = id === selected || id === hover ? '#fff' : overlay ? tones[id] : color(s.player)
      ctx.lineWidth = 1.9
      ctx.shadowColor = tones[id]
      ctx.shadowBlur = 9
      ctx.stroke(path)
      ctx.shadowBlur = 0
    }
    if (objectives && s.objective && !s.objective.earned) {
      const steps = objective(s).steps
      ctx.save()
      for (const { id, path } of paths) {
        const item = steps.find((step) => step.id === id)
        if (!item) continue
        ctx.globalAlpha = 1
        ctx.strokeStyle = item.done ? '#72ecbe' : '#ffcd66'
        ctx.lineWidth = 2.7
        ctx.shadowBlur = 7
        ctx.shadowColor = ctx.strokeStyle
        ctx.stroke(path)
      }
      ctx.restore()
    }
    // Fade the political overlay before it reaches the optical limb.
    if (!flat) {
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      const threshold = 1 - 1 / (radius * radius),
        cs = cos(tilt) * sin(tilt)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      for (let px = 0; px <= w + 5; px += 5) {
        const x = (px - w / 2) / focal
        const c = cos(tilt) ** 2 - threshold * (1 + x * x)
        const det = cs * cs - (sin(tilt) ** 2 - threshold) * c
        const y = det > 0 ? c / (cs + Math.sqrt(det)) : 0
        ctx.lineTo(px, h / 2 - focal * y + 4)
      }
      ctx.lineTo(w, 0)
      ctx.closePath()
      ctx.globalAlpha = 1
      ctx.fillStyle = 'black'
      ctx.shadowBlur = 24
      ctx.shadowColor = 'black'
      ctx.fill()
      ctx.restore()
    }
    ctx.globalAlpha = 1
    const origin = selected || capital(s)
    if (origin && !overlay && !naval && !focus && !tracks.contact && mode !== 'Sea lanes') {
      for (const id of front) {
        if (s.map[origin].patrol === id || s.map[id].patrol === origin) continue
        if (!(routes || selected)) continue
        const [x, y, z] = xy(regions[origin].anchor),
          [u, v, q] = xy(regions[id].anchor)
        if (z < 0 || q < 0 || hypot(u - x, v - y) > w * 0.65) continue
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo((x + u) / 2, (y + v) / 2 - min(74, hypot(u - x, v - y) * 0.24), u, v)
        ctx.strokeStyle = regions[origin].sea.includes(id) ? '#8bdafeaa' : '#ffffff70'
        ctx.setLineDash([4, 5])
        ctx.lineWidth = 1.2
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    const terminals = focus ? endpoints(...focus) : null
    const enabled = (type) => filters.active.includes(type) && ['live', 'now'].includes(filters.period)
    // Command views retain the planning guides necessary to issue an order.
    const showNavy =
      naval ||
      focus ||
      (mode === 'Sea lanes' && enabled('naval') && (!filters.nation || filters.nation === s.player))
    const showSupply =
      logistics || (enabled('supply') && (!filters.nation || filters.nation === s.player))
    const badges =
      relations || (network ? !showSupply : !showNavy)
        ? []
        : network
          ? drawSupply(ctx, s, xy, network, selected, focus, w)
          : drawLanes(ctx, s, xy, mode, focus, naval, w, h)
    markers = []
    boxes = []
    const expanded = tracks.draw(s, xy, w, h, boxes)
    const player = s.player
    const priority = (id) =>
      (id === selected ? -40 : focus?.includes(id) ? -32 : 0) +
      (s.map[id].owner === player ? -20 : s.map[id].owner ? -10 : 0) +
      regions[id].rank
    const ctr = document.querySelector('#controls').getBoundingClientRect()
    const panel = document.querySelector('#panel')
    if (!panel.hidden && (w > 700 || filterOpen)) {
      const r = panel.getBoundingClientRect()
      boxes.push([r.x + r.width * 0.5, r.y + r.height * 0.5, r.width, r.height])
    }
    const summary = document.querySelector('#overview')
    if (!summary.hidden) {
      const r = summary.getBoundingClientRect()
      boxes.push([r.x + r.width / 2, r.y + r.height / 2, r.width, r.height])
    }
    boxes.push([ctr.x + ctr.width * 0.5, ctr.y + ctr.height * 0.5, ctr.width + 8, ctr.height + 10])
    if (w > 700) boxes.push([w / 2, h - 150, 280, 48])
    activity = drawFlows(
      ctx,
      plot,
      xy,
      flat ? scale * 360 : 0,
      space,
      !tracks.contact && !naval && !logistics && !focus,
    )
    const list = ids.slice().sort((a, b) => priority(a) - priority(b))
    for (const id of list) {
      const t = s.map[id],
        own = t.owner === player,
        controlled = !!t.owner
      if (
        expanded &&
        (id === tracks.contact.from ||
          id === tracks.contact.to ||
          tracks.contact.columns?.some((col) => col.from === id))
      )
        continue
      const point = terminals?.[focus.indexOf(id)] ?? regions[id].anchor
      const [x, y, z] = xy(point)
      if (x < 32 || x > w - 32 || y < 100 || y > h - 92 || z < 0.016) continue
      const major =
        (controlled && (id === t.owner || view.alt < 0.5 || own)) ||
        (front.has(id) && view.alt < 0.42 && visible(s, id))
      if (
        !major &&
        id !== selected &&
        !focus?.includes(id) &&
        !(view.alt < 0.19 || mode === 'Strength' || mode === 'Economy')
      )
        continue
      if (!(units || id === selected)) continue
      const known = visible(s, id)
      const tactical = !overlay && mode !== 'Economy' && !naval
      const affiliationKey = affiliation(s, t.owner, known)
      const value =
        !overlay && mode === 'Economy' ? siteCount(t) + '/' + era.sites : known ? t.units : '?'
      const label = String(value),
        job = own && t.queue[0],
        extra = job ? 35 : 0,
        wide = (label.length > 2 ? 68 : 58) + extra + (tactical ? 22 : 0)
      if (!space(x, y - 12, wide + 7, 35)) continue
      const col =
        relations || (network && own)
          ? tones[id]
          : tactical
            ? symbols[affiliationKey].color
            : controlled
              ? color(t.owner)
              : '#b1c1d1'
      ctx.save()
      ctx.translate(Math.round(x), Math.round(y))
      ctx.shadowColor = '#010610'
      ctx.shadowBlur = 8
      ctx.beginPath()
      ctx.roundRect(-wide / 2, -27, wide, 25, 6)
      ctx.fillStyle = '#070d15ec'
      ctx.fill()
      ctx.lineWidth = 1.35
      ctx.strokeStyle = col
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.drawImage(pins[t.owner || id], -wide / 2 + 6, -21, 18, 13)
      if (tactical) ctx.drawImage(marks[affiliationKey], -wide / 2 + 29, -26, 22, 22)
      ctx.fillStyle = '#fff'
      ctx.font = '600 13px Host'
      ctx.textAlign = 'center'
      ctx.fillText(label, (tactical ? 24 : 11) - extra / 2, -10)
      if (job) {
        const x0 = wide / 2 - extra
        ctx.fillStyle = '#ffd37336'
        ctx.fillRect(x0 - 1, -22, 1, 15)
        ctx.drawImage(hammer, x0 + 3, -22, 15, 15)
        ctx.fillStyle = '#ffd373'
        ctx.fillText(job.remaining, x0 + 24, -10)
      }
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.moveTo(-4, -2)
      ctx.lineTo(0, 3)
      ctx.lineTo(4, -2)
      ctx.fill()
      ctx.restore()
      markers.push([x, y - 12, wide, 34, id])
    }
    ctx.font = '600 13px Host'
    ships = badges.filter((b) =>
      drawBadge(
        ctx,
        b,
        b.kind === 'air' || b.kind === 'cover' ? plane : b.kind === 'land' ? truck : ship,
        space,
      ),
    )
    activity.badges()
    if (labels) {
      for (const id of list) {
        if (
          expanded &&
          (id === tracks.contact.from ||
            id === tracks.contact.to ||
            tracks.contact.columns?.some((col) => col.from === id))
        )
          continue
        const p = regions[id],
          t = s.map[id],
          important = id === t.owner || id === selected || focus?.includes(id)
        if (
          !important &&
          (view.alt > 0.7 || (p.rank > 4 && view.alt > 0.245) || (p.rank > 3 && view.alt > 0.42))
        )
          continue
        const [x, y, z] = xy(tagPos[id] || p.pos)
        if (y < h * 0.18 || y > h - 105 || z < 0.046 / radius) continue
        const size = important ? clamp(14 * (h / 850) ** 0.35, 12, 16) : 11
        const txt = { GBR: 'United Kingdom', USA: 'United States', CHN: 'China' }[id] || p.name
        for (const shift of important ? [0, 22, 40, -45] : [0, 15, -13]) {
          if (
            tag(txt, x, y + shift, size, important ? '#ffffff' : '#d8e2eb', important ? 2.3 : 1.45, id)
          )
            break
        }
      }
      for (const [txt, lon, lat] of seas) {
        const [x, y, z] = xy([lon, lat])
        if (z > 0.02 && view.alt < 0.78 && y < h - 168) tag(txt, x, y, 10, '#86b1c8ca', 2)
      }
    }
    // Protect the small instrument labels as well as country labels.
    for (const el of document.querySelectorAll('#readout,#wallet,#flow-bar,nav,#updates')) {
      const r = el.getBoundingClientRect()
      if (r.width) boxes.push([r.x + r.width / 2, r.y + r.height / 2, r.width + 10, r.height + 10])
    }
    dots.draw(
      s,
      lights && !tracks.contact && !naval && !logistics && enabled('moves') ? list : [],
      xy,
      space,
      filters.nation,
      view.alt,
      paths,
      ctx,
    )
    ctx.letterSpacing = '0px'
    if (!document.body.dataset.ready) document.body.dataset.ready = 'true'
  }
  function space(x, y, a, b) {
    if (
      x < 5 ||
      x > w - 5 ||
      y < 65 ||
      y > h - 50 ||
      boxes.some(([u, v, c, d]) => Math.abs(x - u) * 2 < a + c && Math.abs(y - v) * 2 < b + d)
    )
      return false
    boxes.push([x, y, a, b])
    return true
  }
  function tag(text, x, y, size, tint, tracking, id) {
    ctx.font = (size > 11 ? '650 ' : '550 ') + size + 'px Host'
    ctx.letterSpacing = tracking + 'px'
    ctx.textAlign = 'center'
    const label = text.toUpperCase(),
      width = ctx.measureText(label).width + 9
    if (x < width / 2 || x > w - width / 2 || !space(x, y, width, 19)) return false
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 5
    ctx.lineWidth = 2.4
    ctx.strokeStyle = '#08111d88'
    ctx.strokeText(label, x, y + 4)
    ctx.fillStyle = tint
    ctx.fillText(label, x, y + 4)
    ctx.shadowBlur = 0
    if (id) markers.push([x, y, width, 18, id])
    return true
  }
  const hitShip = (x, y) => ships.find((b) => 2 * Math.abs(b.x - x) < b.width && Math.abs(b.y - y) < 16)
  function hitFlow(x, y) {
    if (markers.some(([a, b, u, v]) => 2 * Math.abs(x - a) < u && 2 * Math.abs(y - b) < v)) return
    return activity?.hit(x, y)
  }
  function hit(x, y) {
    for (const [a, b, u, v, id] of markers)
      if (2 * Math.abs(x - a) < u && 2 * Math.abs(y - b) < v) return id
    const d = ctx.getTransform().a
    return paths.find((o) => ctx.isPointInPath(o.path, x * d, y * d, 'evenodd'))?.id
  }
  // Only the terrain uses a smaller back buffer during motion. Borders,
  // labels and hit testing stay at native canvas resolution throughout.
  let motion
  function moving() {
    clearTimeout(motion)
    motion = setTimeout(() => {
      motion = null
      schedule(true)
    }, 140)
    schedule(true)
  }
  function zoom(k) {
    view.alt = clamp(view.alt * k, 0.065, 3.15)
    moving()
  }
  function pan(dx, dy) {
    const d = flat ? scale : (focal * rad) / (view.alt * 1.55)
    view.lon = wrap(view.lon - dx / d / (flat ? 1 : max(0.28, cos(view.lat * rad))))
    view.lat = clamp(view.lat + (dy / d) * (flat ? 1 : 1.45), -79, 81)
    moving()
  }
  function unhover() {
    tip.hidden = true
    hover = null
    c.style.cursor = 'grab'
    schedule()
  }
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture(e.pointerId)
    unhover()
    touches.set(e.pointerId, [e.clientX, e.clientY])
    drag = { x: e.clientX, y: e.clientY, moved: touches.size > 1 }
  })
  c.addEventListener('pointermove', (e) => {
    const x = e.clientX,
      y = e.clientY
    if (drag) {
      touches.set(e.pointerId, [x, y])
      if (touches.size === 2) {
        const [a, b] = touches.values(),
          len = hypot(a[0] - b[0], a[1] - b[1])
        if (pinch && len) zoom(pinch / len)
        pinch = len
        return
      }
      if (drag.moved || hypot(x - drag.x, y - drag.y) > 4) {
        pan(x - drag.x, y - drag.y)
        drag = { x, y, moved: true }
        c.style.cursor = 'grabbing'
      }
    } else if (e.pointerType === 'mouse') {
      const marker = hitShip(x, y)
      const unit = !marker && dots.hit(x, y)
      const flow = !marker && !unit && hitFlow(x, y)
      const id = marker?.home || unit?.id || flow?.item.to || hit(x, y)
      if (!id) {
        if (hover) unhover()
        return
      }
      if (hover !== id) {
        hover = id
        schedule()
      }
      c.style.cursor = 'pointer'
      const s = getState(),
        t = s.map[id]
      tip.hidden = false
      tip.style.left = min(w - 230, x + 16) + 'px'
      tip.style.top = min(h - 95, y + 16) + 'px'
      tip.textContent = unit
        ? unit.text
        : flow
          ? flow.item.label +
            ' · ' +
            routeLabel(flow.item) +
            (flow.item.turn ? ' · Turn ' + flow.item.turn : '')
          : marker
            ? marker.text
            : name(id) +
              ' · ' +
              (visible(s, id)
                ? t.units + (t.units === 1 ? ' division' : ' divisions') + ' · ' + intelligence(s, id)
                : 'Unknown strength') +
              (t.owner === s.player && t.queue.length
                ? '\n' +
                  jobName(t.queue[0]) +
                  ' · ' +
                  t.queue[0].remaining +
                  (t.queue[0].remaining === 1 ? ' turn' : ' turns')
                : '')
    }
  })
  function release(e) {
    touches.delete(e.pointerId)
    pinch = null
    if (touches.size) {
      const [[x, y]] = touches.values()
      drag = { x, y, moved: true }
      return
    }
    if (drag?.moved && e.type === 'pointerup') record(getState(), 'ui', 'Moved the map view.')
    if (drag && !drag.moved && e.type === 'pointerup') {
      const marker = hitShip(e.clientX, e.clientY)
      const unit = !marker && dots.hit(e.clientX, e.clientY)
      const flow = !marker && !unit && hitFlow(e.clientX, e.clientY)
      const id = unit?.id || flow?.item.to || hit(e.clientX, e.clientY)
      const target = marker?.home || id
      record(
        getState(),
        'ui',
        unit
          ? 'Selected ' + unit.code + ' in ' + name(target) + '.'
          : target
            ? 'Selected ' + name(target) + ' on the map.'
            : 'Cleared the map selection.',
        { id: target },
      )
      if (unit) inspectUnit(unit.id, unit.code)
      else if (flow) inspectFlow(flow.index)
      else if (marker?.kind) air(marker.home)
      else if (marker) fleet(marker.home, marker.to)
      else if (id) select(id)
      else clear()
    }
    drag = null
    unhover()
  }
  c.addEventListener('pointerup', release)
  c.addEventListener('pointercancel', release)
  c.addEventListener('pointerleave', unhover)
  let lastZoom = 0
  c.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      unhover()
      if (Date.now() - lastZoom > 400) record(getState(), 'ui', 'Zoomed the map.')
      lastZoom = Date.now()
      zoom(Math.exp(clamp(e.deltaY * 0.0014, -0.36, 0.36)))
    },
    { passive: false },
  )
  window.addEventListener('resize', () => {
    if (beforeContact) fitContact = true
    schedule(true)
  })
  center(capital(getState()) || getState().player, true)
  // The recorded orbital views change only the camera, never the campaign.
  const key = new URLSearchParams(location.search).get('view')
  if (Object.hasOwn(cameras, key)) {
    const {
      center: [lon, lat],
      height: alt,
    } = cameras[key]
    view = { lon, lat, alt }
  }
  return {
    center,
    focusLane,
    zoom,
    pan,
    camera,
    flows(view, settings, key, open) {
      filters = settings
      filterOpen = open
      plot = plotFlows(getState(), view.items, key)
    },
    frameFlow({ from, to }) {
      fitFlow = {
        from,
        to,
        endpoints: [regions[from].anchor, regions[to].anchor],
        kind: from === to ? 'watch' : 'flow',
      }
      schedule(true)
    },
    phase: tracks.phase,
    signals(c, editable = false, fit = false) {
      const axes = (contact) => contact?.columns?.map((col) => col.from).join('/')
      if (c?.columns && axes(c) !== axes(tracks.contact)) {
        if (editable) fit = true
        else fitFlow = c
      }
      if (!editable && beforeContact) {
        view = beforeContact
        beforeContact = null
        fitContact = false
        schedule(true)
      }
      if (editable && fit) {
        beforeContact ??= { ...view }
        fitContact = true
      }
      tracks.set(c, editable)
      schedule(fit || !!fitFlow)
    },
    canOrbit: !!render,
    select: (
      id,
      showNavy = false,
      showSupply = false,
      showPolitics = false,
      showObjectives = false,
    ) => {
      objectives = showObjectives
      politics = showPolitics
      logistics = showSupply
      if (id !== selected || !showNavy) focus = null
      naval = showNavy
      selected = id
      unhover()
    },
    refresh: () => schedule(),
    options(o) {
      ;({ flat, mode, lit, units, lights, labels, routes } = { ...camera(), ...o })
      if (focus && 'flat' in o) focusLane(...focus)
      if (beforeContact && 'flat' in o) fitContact = true
      schedule(true)
    },
  }
}
