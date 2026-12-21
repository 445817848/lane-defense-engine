// Phone support, kept apart from the rest: the game runs without this file. It only uses what the
// page already offers (window.GAME and the page's elements) and adds what a phone lacks:
//   - a layout that fits a small screen, upright or sideways (phone.css)
//   - a way to remove a unit without a right mouse button: a "Remove" switch, or a long press
// Taps already work as clicks, and the first tap starts the sound.
const coarse = matchMedia('(pointer: coarse)').matches
const small = () => Math.min(innerWidth, innerHeight) <= 520
export const isPhone = () => (coarse || new URLSearchParams(location.search).has('phone')) && small()

function setup() {
  const body = document.body, cv = document.getElementById('c')
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = './phone.css'; document.head.append(link)
  if (!document.querySelector('meta[name=viewport]')) { const m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width, initial-scale=1, viewport-fit=cover'; document.head.append(m) }

  const remove = document.createElement('button'); remove.id = 'removetool'; remove.textContent = 'Remove'
  document.getElementById('again').after(remove)
  const hint = document.createElement('div'); hint.id = 'turnhint'; hint.textContent = 'Turn the phone sideways for a bigger board. To remove a unit: press and hold it, or use Remove.'
  cv.after(hint)
  let removing = false
  remove.onclick = () => { removing = !removing; remove.classList.toggle('sel', removing) }

  const cellAt = (e) => window.GAME.cellAt(e.clientX, e.clientY)
  const take = (e) => { const c = cellAt(e); return !!c && window.GAME.remove(c.row, c.col) }
  // In Remove mode a tap takes a unit away instead of placing one. Capture phase, so the page's own
  // click handler never sees that tap.
  cv.addEventListener('click', (e) => {
    if (swallow) { swallow = false; e.stopImmediatePropagation(); e.preventDefault(); return }
    if (!removing) return
    e.stopImmediatePropagation(); e.preventDefault()
    if (take(e)) { removing = false; remove.classList.remove('sel') }
  }, true)
  // press and hold a unit for half a second: removed
  let timer = null, start = null, swallow = false
  cv.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY }; swallow = false
    clearTimeout(timer)
    timer = setTimeout(() => { if (take(start && { clientX: start.x, clientY: start.y })) { swallow = true; navigator.vibrate?.(30) } }, 500)
  })
  const cancel = () => clearTimeout(timer)
  cv.addEventListener('pointerup', cancel); cv.addEventListener('pointercancel', cancel)
  cv.addEventListener('pointermove', (e) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) cancel() })
  cv.addEventListener('contextmenu', (e) => e.preventDefault())

  const fit = () => {
    const on = isPhone()
    body.classList.toggle('phone', on)
    body.classList.toggle('wide', on && innerWidth > innerHeight)
    body.classList.toggle('tall', on && innerWidth <= innerHeight)
    remove.hidden = !on
    if (on && innerWidth > innerHeight) {          // sideways: give the board all the height the strips leave
      body.style.setProperty('--bars', '0px')
      const used = cv.getBoundingClientRect().top + scrollY
      body.style.setProperty('--bars', Math.ceil(used + 4) + 'px')
    }
  }
  addEventListener('resize', fit); addEventListener('orientationchange', fit)
  fit(); setTimeout(fit, 300)
  new MutationObserver(fit).observe(document.getElementById('units'), { childList: true })   // another pack, another bar
  window.PHONE = { fit, get removing() { return removing } }
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', setup); else setup()
