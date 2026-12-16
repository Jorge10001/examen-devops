import { test } from 'node:test'
import assert from 'node:assert/strict'
import { example, validate } from './server/domain.mjs'

test('rechaza códigos QR duplicados', () => {
  const data = structuredClone(example)
  data.events[0].capacity = 3
  data.tickets.push({ ...data.tickets[0], id: 't2' })

  assert.equal(validate(data), 'Hay entradas duplicadas.')
})

test('rechaza una hora de fin igual o anterior a la de inicio', () => {
  const data = structuredClone(example)
  data.events[0].endTime = '09:00'

  assert.equal(validate(data), 'La hora de fin debe ser posterior a la de inicio.')
})

test('una entrada anulada libera el cupo del evento', () => {
  const data = structuredClone(example)
  data.tickets[0].cancelled = true
  data.tickets.push({ ...data.tickets[0], id: 't2', code: 'NUEVA-ENTRADA', cancelled: false })

  assert.equal(validate(data), undefined)
})

test('no permite anular una entrada que ya registró ingreso', () => {
  const data = structuredClone(example)
  data.tickets[0].checkedIn = true
  data.tickets[0].cancelled = true

  assert.equal(validate(data), 'No se puede anular una entrada que ya registró ingreso.')
})
