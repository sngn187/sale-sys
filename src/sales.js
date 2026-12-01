export const statuses = ['Paid', 'Pending', 'Cancelled', 'Refunded']
export const storageKey = 'salesdesk.workspace.v1'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const fullDateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const money = (cents) => currency.format(cents / 100)
export const displayDate = (date, full = false) =>
  (full ? fullDateFormat : dateFormat).format(new Date(date + 'T12:00:00'))

export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
}

export function shiftDate(key, days) {
  const date = new Date(key + 'T12:00:00')
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export const orderTotal = (order) => order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
const orderUnits = (order) => order.items.reduce((sum, item) => sum + item.quantity, 0)
const holdsStock = (order) => order && ['Paid', 'Pending'].includes(order.status)

export function inventoryAfter(products, previous, next) {
  const changes = new Map()
  for (const [order, direction] of [[previous, 1], [next, -1]]) {
    if (!holdsStock(order)) continue
    for (const item of order.items) {
      changes.set(item.productId, (changes.get(item.productId) ?? 0) + direction * item.quantity)
    }
  }

  return products.map((product) => {
    const change = changes.get(product.id)
    if (!change) return product
    const stock = product.stock + change
    if (stock < 0) throw new Error(`Only ${product.stock} available for ${product.name}. Reduce the quantity and try again.`)
    return { ...product, stock }
  })
}

export function summarize(orders) {
  const paid = orders.filter((order) => order.status === 'Paid')
  const revenue = paid.reduce((sum, order) => sum + orderTotal(order), 0)
  return {
    revenue,
    count: orders.length,
    average: paid.length ? Math.round(revenue / paid.length) : 0,
    units: paid.reduce((sum, order) => sum + orderUnits(order), 0),
  }
}

export function rankProducts(orders) {
  const totals = new Map()
  for (const order of orders) {
    if (order.status !== 'Paid') continue
    for (const item of order.items) {
      const entry = totals.get(item.productId) ?? { id: item.productId, name: item.name, revenue: 0, units: 0 }
      entry.revenue += item.price * item.quantity
      entry.units += item.quantity
      totals.set(item.productId, entry)
    }
  }
  return [...totals.values()].sort((a, b) => b.revenue - a.revenue || b.units - a.units)
}

export function revenueSeries(orders, start, end) {
  const day = 86400000
  const span = (Date.parse(end) - Date.parse(start)) / day + 1
  const step = Math.ceil(span / 12)
  const buckets = Array.from({ length: Math.ceil(span / step) }, (_, index) => ({
    start: shiftDate(start, index * step),
    end: shiftDate(start, Math.min((index + 1) * step, span) - 1),
    value: 0,
  }))

  for (const order of orders) {
    if (order.status !== 'Paid' || order.date < start || order.date > end) continue
    const index = Math.floor((Date.parse(order.date) - Date.parse(start)) / day / step)
    buckets[index].value += orderTotal(order)
  }
  return buckets
}

export function createWorkspace() {
  const products = [
    ['Studio Headphones', 'AUD-001', 12900, 48],
    ['Mechanical Keyboard', 'ACC-002', 8900, 32],
    ['Everyday Backpack', 'BAG-003', 7400, 21],
    ['Desk Lamp', 'HME-004', 5900, 16],
    ['Travel Tumbler', 'LIF-005', 3200, 7],
    ['Wireless Mouse', 'ACC-006', 4900, 25],
  ].map(([name, sku, price, stock], index) => ({ id: `p${index}`, name, sku, price, stock, sample: true }))
  const customers = [
    ['Olivia Martin', 'olivia@example.com', '(415) 555-0134'],
    ['Liam Anderson', 'liam@example.com', '(415) 555-0179'],
    ['Emma Wilson', 'emma@example.com', '(415) 555-0142'],
    ['Noah Williams', 'noah@example.com', '(415) 555-0128'],
    ['Ava Robinson', 'ava@example.com', '(415) 555-0165'],
    ['Ethan Davis', 'ethan@example.com', '(415) 555-0102'],
    ['Mia Thompson', 'mia@example.com', ''],
    ['Lucas Lee', 'lucas@example.com', ''],
  ].map(([name, email, phone], index) => ({ id: `c${index}`, name, email, phone, sample: true }))

  const today = dateKey()
  const orders = []
  const volumes = [2, 4, 2, 5, 3, 6, 4, 6, 5, 8]
  for (let daysAgo = 59; daysAgo >= 0; daysAgo--) {
    const block = Math.floor((29 - daysAgo) / 3)
    const volume = daysAgo < 30 ? volumes[block] : volumes[(59 - daysAgo) % 10]
    const count = volume - (daysAgo < 30 ? 0 : 1)
    for (let index = 0; index < count; index++) {
      const number = 1001 + orders.length
      const customer = customers[(daysAgo + index) % customers.length]
      const product = products[(index + daysAgo * 3) % products.length]
      const status = number % 19 === 0 ? 'Refunded' : number % 23 === 0 ? 'Cancelled' : number % 11 === 0 ? 'Pending' : 'Paid'
      orders.push({
        id: `o${number}`,
        number,
        customerId: customer.id,
        customerName: customer.name,
        date: shiftDate(today, -daysAgo),
        status,
        notes: '',
        items: [{ productId: product.id, name: product.name, price: product.price, quantity: 1 + (number % 3) }],
        sample: true,
      })
    }
  }
  return { products, customers, orders, nextNumber: 1001 + orders.length }
}

export function ordersCsv(orders) {
  const rows = [
    ['Order', 'Date', 'Customer', 'Items', 'Status', 'Total (USD)', 'Notes'],
    ...orders.map((order) => [
      `#SO-${order.number}`,
      order.date,
      order.customerName,
      order.items.map((item) => `${item.name} × ${item.quantity}`).join(' | '),
      order.status,
      (orderTotal(order) / 100).toFixed(2),
      order.notes,
    ]),
  ]
  return rows.map((row) => row.map((field) => {
    const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(field) ? "'" + field : field
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}
