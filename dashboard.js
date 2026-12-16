import { loadWorkspace, saveWorkspace } from './store.js'

const get = id => document.getElementById(id)
const paths = {
  ticket: 'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6z M14 5v2m0 4v2m0 4v2',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M7 2v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m-7 2v2h3m4 0h-.1M21 14h-.1',
  plus: 'M5 12h14M12 5v14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM15 15l6 6',
  edit: 'M14 5l5 5M3 21l1-5L17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20z',
  scan: 'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M2 12h20M8 7v2m4-2v2m4-2v2m-8 6v2m4-2v2m4-2v2',
  person: 'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m0-12h5m-2.5-2.5v5',
  ok: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-13 0 3 3 5-6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6'
}

function icon(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('icon')
  path.setAttribute('d', paths[key])
  svg.append(path)
  return svg
}
for (const target of document.querySelectorAll('[data-icon]')) {
  target.replaceWith(icon(target.dataset.icon))
}
const waves = document.querySelector('.waves')
for (let i = 0; i < 26; i++) {
  const wave = document.createElementNS(waves.namespaceURI, 'path')
  wave.setAttribute('d', 'M0 ' + (190 + i * 3) + ' C220 ' + (160 - i * 11) +
    ', 220 ' + (10 + i * 12) + ', 445 ' + (i * 6 - 45))
  waves.append(wave)
}

function el(tag, cls = '', text = '') {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text) node.textContent = text
  return node
}
function action(text, cls, callback, mark) {
  const button = el('button', cls, text)
  button.type = 'button'
  if (mark) button.prepend(icon(mark))
  button.onclick = callback
  return button
}
function sample() {
  const events = [
    ['e1', 'Encuentro de software libre', '2026-12-18', '09:00', '12:00', 12],
    ['e2', 'Taller de APIs', '2026-12-21', '14:00', '16:30', 20],
    ['e3', 'Laboratorio de diseño', '2027-01-07', '10:00', '13:00', 16]
  ].map(([id, name, date, startTime, endTime, capacity]) => ({id, name, date, startTime, endTime, capacity}))
  const names = ['Equipo Ámbar', 'Equipo Índigo', 'Equipo Lima', 'Equipo Coral', 'Equipo Menta',
    'Equipo Ónix', 'Equipo Nube', 'Equipo Sol', 'Equipo Río', 'Equipo Arena', 'Equipo Azul']
  const tickets = names.map((name, i) => ({
    name, id: 't' + i, eventId: i < 8 ? 'e1' : 'e2', code: 'PASE-2026' + (1041 + i),
    checkedIn: [0, 3, 4, 8].includes(i), cancelled: false
  }))
  return {events, tickets}
}
const fold = str => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const asDate = date => new Date(date + 'T12:00:00')
const dateLabel = date => asDate(date).toLocaleDateString('es-EC', {dateStyle: 'long'})
const timeLabel = time => String(time ?? '').slice(0, 5)
const timeRange = item => timeLabel(item.startTime) + '–' + timeLabel(item.endTime)
const matches = (entry, query) => fold(entry).includes(fold(query))
const uid = () => crypto.randomUUID()
const size = 6
let data
let current
let page = 0
let saving = false
const event = () => data.events.find(entry => entry.id === current)
const ticketsOf = id => data.tickets.filter(item => item.eventId === id)
const activeTicketsOf = id => ticketsOf(id).filter(item => !item.cancelled)
const dialog = get('dialog')
get('close').onclick = () => { if (!saving) dialog.close() }
dialog.oncancel = e => { if (saving) e.preventDefault() }

function renderEvents() {
  const list = get('events')
  list.replaceChildren()
  for (const item of data.events.filter(e => matches(e.name, get('findEvent').value))) {
    const button = action('', 'event', () => {
      current = item.id
      resetFilters()
      render()
    })
    button.setAttribute('aria-pressed', String(item.id === current))
    const date = el('span', 'day')
    date.append(el('strong', '', String(asDate(item.date).getDate())),
      el('small', '', asDate(item.date).toLocaleDateString('es-EC', {month:'short'}).replace('.', '')))
    const info = el('span', 'summary')
    info.append(el('strong', '', item.name), el('small', '', timeRange(item) + ' · ' + activeTicketsOf(item.id).length + ' de ' + item.capacity + ' cupos'))
    button.append(date, info)
    list.append(button)
  }
  if (!list.children.length) list.append(el('p', 'empty', 'No se encontraron eventos.'))
}
function resetFilters() {
  get('find').value = ''
  get('filter').value = 'all'
  page = 0
}
function render() {
  renderEvents()
  const info = event()
  const tickets = ticketsOf(current)
  const activeTickets = tickets.filter(ticket => !ticket.cancelled)
  get('date').textContent = dateLabel(info.date) + ' · ' + timeRange(info)
  get('eventName').textContent = info.name
  const occupancy = Math.round(100 * activeTickets.length / info.capacity)
  const remaining = info.capacity - activeTickets.length
  const isFull = remaining === 0
  const isNearlyFull = occupancy >= 80 && !isFull
  const regularStatus = activeTickets.length + ' de ' + info.capacity + ' cupos reservados'
  const capacityStatus = isFull
    ? 'Aforo completo · ' + info.capacity + ' entradas'
    : isNearlyFull
      ? 'Pocos cupos · ' + remaining + (remaining === 1 ? ' cupo disponible' : ' cupos disponibles')
      : regularStatus
  get('capacity').textContent = capacityStatus + ' · ' + occupancy + '% ocupado'
  const meter = get('meter')
  meter.classList.toggle('near-full', isNearlyFull)
  meter.classList.toggle('full', isFull)
  meter.setAttribute('aria-valuemax', String(info.capacity))
  meter.setAttribute('aria-valuenow', String(activeTickets.length))
  meter.firstElementChild.style.width = (100 * activeTickets.length / info.capacity) + '%'
  get('issue').disabled = activeTickets.length >= info.capacity
  const stats = get('stats')
  stats.replaceChildren()
  for (const [key, name, count] of [
    ['ticket', 'Entradas vigentes', activeTickets.length],
    ['person', 'Cupos libres', remaining],
    ['ok', 'Ingresos', activeTickets.filter(t => t.checkedIn).length]
  ]) {
    const item = el('div', 'stat ' + key)
    const value = el('div')
    value.append(el('small', '', name), el('strong', '', String(count)))
    item.append(icon(key), value)
    stats.append(item)
  }
  renderList()
}
function renderList() {
  const filter = get('filter').value
  const list = ticketsOf(current).filter(t =>
    matches(t.name + ' ' + t.code, get('find').value) &&
    (filter === 'all' || (filter === 'cancelled' ? t.cancelled : !t.cancelled && t.checkedIn === (filter === 'in'))))
  const start = page * size
  const table = el('table')
  const labels = table.createTHead().insertRow()
  for (const title of ['Participante', 'Código', 'Estado', 'Entrada']) labels.append(el('th', '', title))
  const rows = table.createTBody()
  for (const ticket of list.slice(start, start + size)) {
    const row = rows.insertRow()
    const person = row.insertCell()
    person.append(el('strong', '', ticket.name), el('small', 'mobileCode', ticket.code))
    row.insertCell().append(el('code', '', ticket.code))
    const status = ticket.cancelled ? ['badge red', 'Anulada'] : ticket.checkedIn ? ['badge green', 'Ingresó'] : ['badge', 'Pendiente']
    row.insertCell().append(el('span', status[0], status[1]))
    const view = action(ticket.cancelled ? 'Ver estado' : 'Ver QR', 'ghost', () => showTicket(ticket), ticket.cancelled ? null : 'qr')
    view.setAttribute('aria-label', (ticket.cancelled ? 'Ver estado de ' : 'Ver QR de ') + ticket.name)
    row.insertCell().append(view)
  }
  get('roster').replaceChildren(list.length ? table : el('p', 'empty', ticketsOf(current).length
    ? 'No hay participantes con ese filtro.' : 'Emite la primera entrada de este evento.'))
  get('count').textContent = list.length ? (start + 1) + ' a ' + Math.min(start + size, list.length) + ' de ' + list.length : '0 participantes'
  get('prev').disabled = page === 0
  get('next').disabled = start + size >= list.length
}
get('prev').onclick = () => { page--; renderList() }
get('next').onclick = () => { page++; renderList() }
get('findEvent').oninput = renderEvents
get('find').oninput = get('filter').onchange = () => { page = 0; renderList() }

function popup(title, ...nodes) {
  get('dialogTitle').textContent = title
  get('dialogBody').replaceChildren(...nodes)
  get('error').textContent = ''
  if (!dialog.open) dialog.showModal()
  get('dialogBody').querySelector('input,button')?.focus()
}
function field(label, name, type, value = '') {
  const wrapper = el('label', '', label)
  const input = el('input')
  Object.assign(input, {name, type, required:true, value})
  if (type === 'text') input.maxLength = 70
  if (type === 'number') Object.assign(input, {min:'1', max:'100000', step:'1'})
  if (type === 'date') Object.assign(input, {min:'1900-01-01', max:'9999-12-31'})
  wrapper.append(input)
  return wrapper
}
function form(title, submitLabel, fields, process) {
  const node = el('form')
  const submit = el('button', '', submitLabel)
  submit.type = 'submit'
  node.append(...fields, submit)
  node.onsubmit = async e => {
    e.preventDefault()
    if (saving) return
    const values = Object.fromEntries([...new FormData(node)].map(([k, v]) => [k, v.trim()]))
    if (Object.values(values).includes('')) {
      get('error').textContent = 'Completa los campos sin dejar solo espacios.'
      return
    }
    saving = true
    submit.disabled = true
    get('error').textContent = ''
    try {
      await process(values)
    } catch {
      get('error').textContent = 'No se pudo completar la operación. Revisa la conexión y recarga la página para consultar los datos actuales.'
    } finally {
      saving = false
      submit.disabled = false
    }
  }
  popup(title, node)
}
async function commit(draft, selected = current) {
  await saveWorkspace(draft)
  data = draft
  current = selected
  resetFilters()
  get('findEvent').value = ''
  render()
}
function eventForm(edit) {
  const info = edit ? event() : null
  form(edit ? 'Editar evento' : 'Crear evento', edit ? 'Guardar cambios' : 'Crear evento', [
    field('Nombre del evento', 'name', 'text', info?.name),
    field('Fecha', 'date', 'date', info?.date),
    field('Hora de inicio', 'startTime', 'time', info ? timeLabel(info.startTime) : '09:00'),
    field('Hora de fin', 'endTime', 'time', info ? timeLabel(info.endTime) : '10:00'),
    field('Aforo máximo', 'capacity', 'number', info?.capacity)
  ], async values => {
    const id = info?.id ?? uid()
    const capacity = Number(values.capacity)
    if (values.endTime <= values.startTime) {
      get('error').textContent = 'La hora de fin debe ser posterior a la de inicio.'
      return
    }
    if (capacity < activeTicketsOf(id).length) {
      get('error').textContent = 'El aforo debe cubrir todas las entradas vigentes.'
      return
    }
    const draft = structuredClone(data)
    const item = {id, name:values.name, date:values.date, startTime:values.startTime, endTime:values.endTime, capacity}
    if (edit) draft.events = draft.events.map(ev => ev.id === id ? item : ev)
    else draft.events.unshift(item)
    await commit(draft, id)
    dialog.close()
  })
}
get('create').onclick = () => eventForm(false)
get('edit').onclick = () => eventForm(true)
get('issue').onclick = () => form('Emitir entrada', 'Emitir entrada', [
  el('p', 'context', event().name), field('Alias del participante', 'name', 'text')
], async values => {
  if (activeTicketsOf(current).length >= event().capacity) {
    get('error').textContent = 'Se alcanzó el aforo del evento.'
    return
  }
  let code
  do { code = 'PASE-' + uid().slice(0, 8).toUpperCase() } while (data.tickets.some(t => t.code === code))
  const ticket = {id: uid(), eventId: current, name: values.name, code, checkedIn:false, cancelled:false}
  const draft = structuredClone(data)
  draft.tickets.unshift(ticket)
  await commit(draft)
  showTicket(ticket)
})
function showTicket(ticket) {
  const card = el('div', 'pass')
  card.append(el('h4', '', event().name), el('p', '', dateLabel(event().date) + ' · ' + timeRange(event())),
    el('strong', '', ticket.name), el('code', '', ticket.code))
  if (ticket.cancelled) {
    card.append(el('p', 'cancelledNote', 'Entrada anulada. Este código ya no permite el ingreso.'))
  } else {
    const canvas = el('canvas')
    canvas.setAttribute('aria-label', 'Código QR de la entrada ' + ticket.code)
    const q = new window.QRCode(-1, window.QRErrorCorrectLevel.M)
    q.addData(ticket.code)
    q.make()
    const count = q.getModuleCount()
    const side = (count + 8) * 10
    canvas.width = canvas.height = side
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, side, side)
    ctx.fillStyle = '#080d20'
    for (let row=0; row<count; row++) {
      for (let col=0; col<count; col++) {
        if (q.isDark(row, col)) ctx.fillRect((col + 4)*10, (row + 4)*10, 10, 10)
      }
    }
    card.append(canvas, el('small', '', ticket.checkedIn ? 'Ingreso registrado' : 'Pendiente de ingreso'))
  }
  const controls = el('div','actions')
  if (!ticket.cancelled) controls.append(action('Imprimir', 'outline', () => window.print()))
  if (!ticket.cancelled && !ticket.checkedIn) {
    controls.append(action('Validar código', '', () => validate(ticket.code), 'scan'))
    controls.append(action('Anular entrada', 'danger', () => cancelTicket(ticket.id)))
  }
  popup('Entrada individual', card, controls)
}
async function cancelTicket(id) {
  const existing = data.tickets.find(item => item.id === id)
  if (!existing || existing.cancelled || existing.checkedIn) return
  if (!window.confirm('¿Anular esta entrada? Su QR quedará inválido y el cupo volverá a estar disponible.')) return
  const draft = structuredClone(data)
  const ticket = draft.tickets.find(item => item.id === id)
  ticket.cancelled = true
  try {
    await commit(draft)
  } catch {
    get('error').textContent = 'No se pudo anular la entrada. Revisa la conexión y vuelve a intentarlo.'
    return
  }
  popup('Entrada anulada', el('h4', '', ticket.name),
    el('p', 'context', 'El QR quedó invalidado y el cupo está disponible.'))
}
function validate(initial = '') {
  form('Control de acceso', 'Confirmar ingreso', [
    el('p', 'context', event().name), field('Código de entrada', 'code', 'text', initial)
  ], async values => {
    const draft = structuredClone(data)
    const t = draft.tickets.find(item => item.code.toUpperCase() === values.code.toUpperCase())
    if (!t || t.eventId !== current) {
      get('error').textContent = 'El código no corresponde a este evento.'
      return
    }
    if (t.cancelled) {
      get('error').textContent = 'Esta entrada fue anulada. Se rechazó el ingreso.'
      return
    }
    if (t.checkedIn) {
      get('error').textContent = 'Esta entrada ya se utilizó. Se rechazó el segundo ingreso.'
      return
    }
    t.checkedIn = true
    await commit(draft)
    popup('Ingreso registrado', el('h4','',t.name), el('p', 'context', event().name + ' · ' + t.code),
      action('Validar otra entrada', '', () => validate(), 'scan'))
  })
}
get('validate').onclick = () => validate()

async function initialize() {
  try {
    data = await loadWorkspace()
    if (data == null) {
      data = sample()
      await saveWorkspace(data)
    }
    if (!Array.isArray(data.events) || !data.events.length || !Array.isArray(data.tickets)) throw Error('Invalid workspace')
    current = data.events[0].id
    render()
    get('create').disabled = false
    get('state').hidden = true
    get('dashboard').hidden = false
  } catch {
    get('state').replaceChildren(el('p', '', 'No se pudieron cargar los eventos. Comprueba el almacenamiento y vuelve a intentarlo.'),
      action('Volver a intentar', 'outline', initialize))
  }
}
initialize()

