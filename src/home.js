import { showUpdates, dismissUpdates } from './releases.js'
const $ = (s) => document.querySelector(s)
const all = (s) => Array.from(document.querySelectorAll(s))
const balance = $('#balance-level')
if (balance)
  balance.onchange = () =>
    all('#balance-compare section > div').forEach((table, i) => {
      table.hidden = i !== balance.selectedIndex
    })
const banner = $('#news')
banner.hidden = !showUpdates()
$('#hide-news').onclick = () => {
  banner.hidden = true
  dismissUpdates()
}
for (const link of all('[data-updates]')) link.onclick = () => $('#subscribe').showModal()
$('#subscribe button').onclick = () => $('#subscribe').close()
const zoom = $('#zoom')
zoom.onclick = () => zoom.close()
function enlarge(img) {
  const display = zoom.querySelector('img')
  display.src = img.src
  display.alt = img.alt
  zoom.showModal()
}
for (const entry of all('article')) {
  const buttons = Array.from(entry.querySelectorAll('button'))
  const figures = entry.querySelectorAll('figure')
  buttons.forEach(
    (b, i) =>
      (b.onclick = () =>
        buttons.forEach((x, j) => {
          x.setAttribute('aria-pressed', i === j)
          figures[j].hidden = i !== j
        })),
  )
  figures.forEach(
    (f) =>
      (f.querySelector('a').onclick = (e) => {
        e.preventDefault()
        enlarge(f.querySelector('img'))
      }),
  )
}
const frames = all('.panorama')
let position = 0
function selectGlobe(delta) {
  position = (position + delta + frames.length) % frames.length
  frames.forEach((el, i) => el.classList.toggle('current', position === i))
  $('#position').textContent = frames[position].alt
  $('#index').textContent = '0' + (position + 1)
}
$('#prev').onclick = () => selectGlobe(-1)
$('#next').onclick = () => selectGlobe(1)
const features = all('.features button')
const screen = $('#preview img')
features.forEach(
  (button, i) =>
    (button.onclick = () => {
      features.forEach((other, j) => other.setAttribute('aria-pressed', i === j))
      const source = $(button.dataset.source + ' figure:nth-of-type(' + button.dataset.figure + ') img')
      screen.src = source.src
      screen.alt = source.alt
      $('#preview-link').href = button.dataset.source
    }),
)
$('#preview').onclick = () => enlarge(screen)
features[0].click()
$('#entry-select').onchange = (e) => {
  const el = document.getElementById(e.target.value)
  $('#feed').scrollTop = el.offsetTop
}
const entries = all('article')
$('#feed').onscroll = () => {
  const current = entries.findLast((a) => a.offsetTop <= $('#feed').scrollTop + 60)
  if (current) $('#entry-select').value = current.id
}
