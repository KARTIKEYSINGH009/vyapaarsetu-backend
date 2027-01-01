import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeMatches } from './bridge-matches'
import { EMPTY_KNOWLEDGE } from './judge-knowledge'

test('service owner gets seeded demand-side match with reasons, both views', () => {
  const k = { ...EMPTY_KNOWLEDGE, businessType: 'Service provider', products: 'AI Agents', customers: 'Small Business Owners', item: 'More Customers', location: 'Bhopal', language: 'en' }
  const m = bridgeMatches(k, 'Kartikey')
  assert.ok(m.length >= 1)
  assert.equal(m[0].seeded, true)
  assert.ok(m[0].score > 0 && m[0].reasons.length >= 2)
  assert.match(m[0].supplierView, /Kartikey/)
  assert.match(m[0].customerView, /Kartikey/)
  assert.doesNotMatch(JSON.stringify(m), /jar|pickle/i)
})

test('tailor demand matches seeded fabric supply inside ceiling; over-ceiling filtered', () => {
  const base = { ...EMPTY_KNOWLEDGE, businessType: 'Manufacturer', products: 'Stitched clothes', customers: 'Local families', item: 'cotton fabric', quantity: 500, location: 'Indore', language: 'hi' }
  const ok = bridgeMatches({ ...base, ceilingPaise: 12000 }, 'Meera')
  assert.ok(ok.some((x) => x.id === 'seed-fabric-supplier'))
  const tight = bridgeMatches({ ...base, ceilingPaise: 10000 }, 'Meera')
  assert.ok(!tight.some((x) => x.id === 'seed-fabric-supplier'))
})

test('unknown business gets no invented matches', () => {
  assert.deepEqual(bridgeMatches({ ...EMPTY_KNOWLEDGE }, 'Owner'), [])
})
