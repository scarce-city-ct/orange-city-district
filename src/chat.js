// Talking to a BlockFrog. Each frog has its own answers. There's nothing to collect and nothing is counted.
const $ = id => document.getElementById(id)

/** What a frog says next. Pure, so it can be tested. `visits` counts earlier talks this session. */
export function reply(frog, ask, { visits = 0 } = {}) {
  if (ask === 'hi') return visits ? frog.again[(visits - 1) % frog.again.length] : frog.hi
  return { block: frog.about, day: frog.day, city: frog.city }[ask]
}
export const ASKS = [['block', 'Which block are you?'], ['day', 'What do you do all day?'], ['city', 'How do you like the city?']]
export const title = block => `BlockFrog #${block.toLocaleString('en-US')}`

export function chat() {
  let now = null, visits = new Map(), typing, asked = new Set()
  const say = text => { clearInterval(typing); $('frog-says').setAttribute('aria-label', text); const box = $('frog-words')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.textContent = text; return }
    const from = performance.now(); box.textContent = ''; typing = setInterval(() => { const i = Math.min(text.length, Math.round((performance.now() - from) / 14)); box.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typing) }, 30) }
  const ask = key => { if (!now) return; const row = ASKS.find(a => a[0] === key); $('frog-you').textContent = `You: ${key === 'hi' ? visits.get(now.block) ? 'Hi again.' : 'Hi! What are you doing here?' : row[1]}`; asked.add(key); say(reply(now, key, { visits: visits.get(now.block) ?? 0 })); for (const b of $('frog-asks').children) b.classList.toggle('done', asked.has(b.dataset.ask)) }
  const me = {
    get with() { return now?.block ?? null },
    open(frog) {
      now = frog; asked = new Set(); $('frog').hidden = false; $('frog-name').textContent = title(frog.block); $('frog-dot').style.background = frog.color
      ask('hi')
    },
    ask, close() { if (!now) return; visits.set(now.block, (visits.get(now.block) ?? 0) + 1); now = null; clearInterval(typing); $('frog').hidden = true },
  }
  $('frog-asks').replaceChildren(...[...ASKS, ['bye', 'See you around']].map(([key, words], i) => { const b = document.createElement('button'), n = document.createElement('kbd'); b.type = 'button'; b.dataset.ask = key; n.textContent = key === 'bye' ? 'E' : i + 1; b.append(n, words); b.addEventListener('click', () => { key === 'bye' ? me.close() : ask(key); $('world').focus() }); return b }))
  return me
}
