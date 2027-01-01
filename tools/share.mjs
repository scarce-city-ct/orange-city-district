// Makes a link that opens your build in the city, on any phone or computer, and checks that it works.
//   npm run share                     after you've pushed your branch
//   npm run share -- name branch      for a given GitHub name and branch
import { execFileSync } from 'node:child_process'
import { checkFiles } from '../src/check.js'
import { EDGE, LOT, OPEN_SIDE } from '../src/layout.js'
import { fetchShared, linkFor, readFrom, REPO } from '../src/shared.js'

const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
const stop = why => { console.log(why); process.exit(1) }
const branch = process.argv[3] ?? git('rev-parse', '--abbrev-ref', 'HEAD')
const who = process.argv[2] ?? git('remote', '-v').split('\n').map(l => new RegExp(`github\\.com[:/]([^/]+)/${REPO}`, 'i').exec(l)?.[1]).find(n => n && n.toLowerCase() !== 'scarce-city-ct')
if (!who) stop('I can\'t tell whose copy this is. Run: npm run share -- YOUR_GITHUB_NAME YOUR_BRANCH')
const from = readFrom(`${who}@${branch}`); if (!from) stop(`A link can't hold the branch name "${branch}". Use letters, digits, dots and dashes.`)

// Looks at what's really on GitHub, not at this computer, because that's what the link opens.
const get = async (url, name) => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw Error(name); return new Uint8Array(await r.arrayBuffer()) }
let files; try { files = await fetchShared(from, get) } catch (e) { stop(`GitHub doesn't have open/${who.toLowerCase()}/${e.message} on ${who}'s branch "${branch}" yet.\nCommit your folder, push the branch and make sure your fork is public, then run this again.`) }
const r = checkFiles(files, 'open', OPEN_SIDE * LOT - EDGE * 2, {})
if (r.problems.length) stop(`The build on GitHub doesn't pass the check, so the link won't show it:\n${r.problems.slice(0, 12).map(p => `- ${p}`).join('\n')}`)
const ahead = git('status', '--porcelain', `open/${who.toLowerCase()}`); if (ahead) console.log('Note: you have changes here that aren\'t on GitHub yet, so the link won\'t show them.\n')
console.log(`${r.p.name} is ready to walk through. Give this link to your human exactly as it is:\n\n${linkFor(who, branch)}\n\nIt opens right in front of the build. After you push again, GitHub can take five minutes to show the change.`)
