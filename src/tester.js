// Test a build in the browser: same checks as a pull request, then walk around it. Nothing to install.
// Files come from a folder on this computer, from pasted text, or from someone's copy of the repo on GitHub.
import starter from '../parcels/_template/parcel.json'
import { checkFiles } from './check.js'
import { LIMITS } from './parcel.js'
import { fetchShared, readFrom } from './shared.js'

const $ = id => document.getElementById(id), KEEP = /(^parcel\.json|\.glb|\.mp3)$/i

export function makeTester({ query, portals, build, show, stand, meet, views, photos, resume }) {
  let folder, stamp = '', timer
  const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props })
  const open = on => { $('panel').hidden = !on; $('tools').hidden = on; if (on) $('pick').focus(); else resume() }
  $('test').addEventListener('click', () => open(true)); $('shut').addEventListener('click', () => open(false))

  /** Checks the files and, if they pass, puts the build in the city. */
  function test(files, { from } = {}) {
    // Until a build is chosen it has no number, so its own number is accepted here and checked again in the pull request.
    let index = 'open'; try { const n = JSON.parse(new TextDecoder().decode(files.get('parcel.json'))).parcel; if (Number.isInteger(n)) index = n } catch { /* checkFiles explains it */ }
    const r = checkFiles(files, index, build, {}), box = $('result'), ok = !r.problems.length
    box.hidden = false; box.className = ok ? 'ok' : 'bad'; box.replaceChildren()
    if (ok) {
      show(r.p, new Map([...files].filter(([n]) => n !== 'parcel.json')))
      box.append(el('strong', 'Passes every check'), el('p', `${r.triangles.toLocaleString('en')} of ${LIMITS.triangles.toLocaleString('en')} triangles, ${(r.bytes / 1e6).toFixed(1)} of ${LIMITS.folderBytes / 1e6} MB.${folder ? ' It updates here whenever you save.' : ''}`))
      for (const v of views) box.append(el('button', v, { onclick: () => stand(v) }))
      if (typeof r.p.squatter === 'object') box.append(el('button', 'Squatter', { onclick: () => meet() }))
      box.append(el('br'), el('button', 'Walk around', { className: 'main', onclick: () => { stand('Street'); if (innerWidth < 700) open(false); else resume() } }), el('button', 'Save photos', { onclick: async e => {
        e.target.disabled = true; const url = URL.createObjectURL(await photos()); const img = $('shots') ?? box.appendChild(el('img', '', { id: 'shots', alt: 'Four views of this build' })); if (img.src) URL.revokeObjectURL(img.src); img.src = url; Object.assign(el('a', ''), { href: url, download: 'my-build.png' }).click(); e.target.disabled = false } }))
      box.append(el('p', r.p.squatter === 'yes' ? 'Orange City will pick where your Squatter hides.' : r.p.squatter === 'no' ? 'No Squatter in this build.' : r.p.squatter ? 'The Squatter you see is a sample. Its final look comes from the parcel you pick.' : 'Would you like a Squatter hiding in here? AGENTS.md says how to answer.'))
      box.append(el('p', 'Look from all four views. Can you tell what it is without its sign? Can you walk in and back out?'))
    } else {
      const ul = el('ul', ''); for (const p of r.problems.slice(0, 12)) ul.append(el('li', p))
      box.append(el('strong', `${r.problems.length} ${r.problems.length === 1 ? 'thing' : 'things'} to fix`), ul)
      if (r.problems.length > 12) box.append(el('p', `And ${r.problems.length - 12} more.`))
      box.append(el('button', 'Copy for my agent', { onclick: async e => { await navigator.clipboard.writeText(`The Orange City check found these problems with my build:\n${r.problems.map(p => `- ${p}`).join('\n')}`); e.target.textContent = 'Copied' } }))
    }
    $('notice').hidden = !(ok && from); if (from) $('notice').textContent = `${r.p?.name ?? 'A build'} by ${from}. A preview, not reviewed and not part of the city.`
    return ok
  }
  const problem = text => { const box = $('result'); box.hidden = false; box.className = 'bad'; box.replaceChildren(el('strong', text)) }
  const read = async list => { // Takes the files that sit beside parcel.json, wherever the folder starts.
    const home = list.find(f => /(^|\/)parcel\.json$/.test(f.path))?.path.replace(/parcel\.json$/, '') ?? ''
    const own = list.filter(f => f.path.startsWith(home) && !f.path.slice(home.length).includes('/') && !/^\./.test(f.path.slice(home.length)))
    if (own.reduce((n, f) => n + f.file.size, 0) > 60e6) { problem('That folder is too big to be one build. Choose the folder with parcel.json in it.'); return }
    return new Map(await Promise.all(own.map(async f => [f.path.slice(home.length), new Uint8Array(await f.file.arrayBuffer())])))
  }
  const stop = () => { clearInterval(timer); folder = undefined; stamp = '' }
  const start = async list => { open(true); const files = await read(list); if (files) test(files) }

  // Chrome and Edge can keep an eye on the folder, so the city updates as an agent edits it.
  async function look() {
    if (!folder) return
    try {
      const list = []; for await (const h of folder.values()) if (h.kind === 'file' && !h.name.startsWith('.')) list.push({ path: h.name, file: await h.getFile() })
      const now = list.map(f => `${f.path}:${f.file.lastModified}:${f.file.size}`).sort().join('|')
      if (now === stamp) return
      stamp = now; const files = await read(list); if (files) test(files)
    } catch { stop(); problem('Lost sight of that folder. Choose it again.') }
  }
  const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, webkitdirectory: true })
  input.addEventListener('change', () => { stop(); if (input.files.length) start([...input.files].map(f => ({ path: f.webkitRelativePath || f.name, file: f }))); input.value = '' })
  $('pick').addEventListener('click', async () => {
    if (!window.showDirectoryPicker) return input.click()
    try { const picked = await window.showDirectoryPicker({ id: 'orange-city-build' }); stop(); folder = picked; await look(); timer = setInterval(look, 1200) }
    catch (e) { if (e.name !== 'AbortError') input.click() }
  })
  const loose = $('pick-files').querySelector('input')
  loose.addEventListener('change', () => { stop(); if (loose.files.length) start([...loose.files].map(f => ({ path: f.name, file: f }))); loose.value = '' })
  $('paste-go').addEventListener('click', () => { stop(); test(new Map([['parcel.json', new TextEncoder().encode($('paste').value)]])) })

  $('starter').addEventListener('click', () => {
    const text = JSON.stringify({ ...starter, parcel: 'open' }, null, 2), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    Object.assign(el('a', ''), { href: url, download: 'parcel.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); $('paste').value = text
    stop(); test(new Map([['parcel.json', new TextEncoder().encode(text)]]))
  })

  let depth = 0
  addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { depth++; $('drop').hidden = false } })
  addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('drop').hidden = true } })
  addEventListener('dragover', e => e.preventDefault())
  addEventListener('drop', async e => {
    e.preventDefault(); depth = 0; $('drop').hidden = true; stop()
    const list = [], walk = async (entry, at) => {
      if (entry.isFile) { if (KEEP.test(entry.name)) list.push({ path: at + entry.name, file: await new Promise((y, n) => entry.file(y, n)) }) }
      else if (!/^(\.git|node_modules)$/.test(entry.name) && list.length < 200) { const r = entry.createReader(); for (;;) { const some = await new Promise((y, n) => r.readEntries(y, n)); if (!some.length) break; for (const s of some) await walk(s, `${at}${entry.name}/`) } }
    }
    for (const entry of [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean)) await walk(entry, '')
    if (list.length) start(list); else { open(true); problem('No build in there. Drop the folder that holds parcel.json.') }
  })

  // ?test or #test opens straight to this panel, for links from other pages.
  if (query.has('test') || location.hash === '#test') open(true)

  // ?from=name or ?from=name@branch opens a build straight from that person's copy on GitHub.
  const from = readFrom(query.get('from'))
  if (from) (async () => {
    // You land in front of the plot straight away, so it's clear where the build will appear.
    stand('Street'); $('notice').hidden = false; $('notice').textContent = `Loading ${from.who}'s build`
    const get = async (url, name) => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw Error(name); return new Uint8Array(await r.arrayBuffer()) }
    try {
      const ok = test(await fetchShared(from, get), { from: from.who })
      if (ok) { stand('Street'); open(false) } else { open(true); $('notice').hidden = false; $('notice').textContent = `${from.who}'s build doesn't pass the check yet` }
    } catch (e) { $('notice').hidden = true; open(true); problem(`Couldn't load ${e.message} from ${from.who}'s copy on GitHub, branch ${from.branch}. Is it pushed, and is the copy public?`) }
  })()
}
