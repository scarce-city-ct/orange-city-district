// Talking to a BlockFrog. Each frog has its own answers, remembers that you met, and can point you to one you haven't found.
const $ = id => document.getElementById(id)

/** What a frog says next. Pure, so it can be tested. `visits` counts earlier talks this session. */
export function reply(frog, ask, { frogs, met, visits = 0 }) {
  if (ask === 'hi') return visits ? frog.again[(visits - 1) % frog.again.length] : frog.hi
  if (ask === 'block') return frog.about
  if (ask === 'mint') return frog.mint
  const left = frogs.filter(f => !met.has(f.block) && f.block !== frog.block)
  if (!left.length) return 'You\u2019ve met all eleven of us. That makes you the only person the whole pond knows by name.'
  const pick = left.map(f => [Math.hypot(f.at[0] - frog.at[0], f.at[1] - frog.at[1]), f]).sort((a, b) => a[0] - b[0])[Math.min(visits, left.length - 1)][1]
  return `${frog.tip ?? 'Maybe.'} ${pick.hint}`
}
export const ASKS = [['block', 'Which block are you?'], ['mint', 'When do you mint?'], ['others', 'Seen any other frogs?']]
export const title = block => `BlockFrog #${block.toLocaleString('en-US')}`

export function chat({ frogs, met, save, onMeet }) {
  let now = null, visits = new Map(), typing, asked = new Set()
  const say = text => { clearInterval(typing); $('frog-says').setAttribute('aria-label', text); const box = $('frog-words')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.textContent = text; return }
    const from = performance.now(); box.textContent = ''; typing = setInterval(() => { const i = Math.min(text.length, Math.round((performance.now() - from) / 14)); box.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typing) }, 30) }
  const ask = key => { if (!now) return; const row = ASKS.find(a => a[0] === key); $('frog-you').textContent = `You: ${key === 'hi' ? visits.get(now.block) ? 'Hi again.' : 'Hi! What are you doing here?' : row[1]}`; asked.add(key); say(reply(now, key, { frogs, met, visits: visits.get(now.block) ?? 0 })); for (const b of $('frog-asks').children) b.classList.toggle('done', asked.has(b.dataset.ask)) }
  const me = {
    get with() { return now?.block ?? null },
    open(frog) {
      now = frog; asked = new Set(); $('frog').hidden = false; $('frog-name').textContent = title(frog.block); $('frog-dot').style.background = frog.color
      const first = !met.has(frog.block); if (first) { met.add(frog.block); save(); onMeet?.(met.size, frogs.length) }
      $('frog-count').textContent = `${met.size} of ${frogs.length} found`; ask('hi')
    },
    ask, close() { if (!now) return; visits.set(now.block, (visits.get(now.block) ?? 0) + 1); now = null; clearInterval(typing); $('frog').hidden = true },
  }
  $('frog-asks').replaceChildren(...[...ASKS, ['bye', 'See you around']].map(([key, words], i) => { const b = document.createElement('button'), n = document.createElement('kbd'); b.type = 'button'; b.dataset.ask = key; n.textContent = key === 'bye' ? 'E' : i + 1; b.append(n, words); b.addEventListener('click', () => { key === 'bye' ? me.close() : ask(key); $('world').focus() }); return b }))
  return me
}
