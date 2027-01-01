import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RUN } from '../src/light.js'
import { LIMITS } from '../src/parcel.js'

const guide = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8')
test('the guide says how many lights really run', () => assert(guide.includes(`nearest ${RUN.high} on a fast computer, ${RUN.mid} on most laptops and phones, and ${RUN.low} on slow ones`)))
test('the guide and the checker agree on lights', () => { assert(guide.includes(`You may use ${LIMITS.lights}`)); assert(guide.includes(`${LIMITS.lights} lights`)) })
test('the guide asks for a look at night, at high and low quality', () => { assert.match(guide, /always night/); assert.match(guide, /\?quality=high.*\?quality=low/); assert.doesNotMatch(guide, /morning|dusk|time=/i) })
