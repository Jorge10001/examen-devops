import { test } from 'node:test'
import assert from 'node:assert/strict'
import { example, validate } from './server/domain.mjs'

test('rechaza códigos QR duplicados', () => {
  const data = structuredClone(example)
  data.events[0].capacity = 3
  data.tickets.push({ ...data.tickets[0], id: 't2' })

  assert.equal(validate(data), 'Hay entradas duplicadas.')
})