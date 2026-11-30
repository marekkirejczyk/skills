// Hidden black-box acceptance test for the bulk-discount feature.
// Usage: APP_DIR=/path/to/app node --test acceptance.test.mjs
// Talks only to the HTTP API (the app's external contract), so it grades any arm.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'

const APP_DIR = process.env.APP_DIR
const PORT = 4900 + Math.floor(Math.random() * 90)
const BASE = `http://localhost:${PORT}`

const PRODUCTS = {
  P100: { name: 'Coffee beans 1kg', price: 2499, category: 'grocery', weight: 1 },
  P200: { name: 'Espresso machine', price: 34900, category: 'appliances', weight: 9 },
  P300: { name: 'Mug', price: 899, category: 'kitchen', weight: 0.4 },
  P400: { name: 'Tea sampler', price: 1599, category: 'grocery', weight: 0.5 },
  P500: { name: 'Grinder', price: 12900, category: 'appliances', weight: 6 },
  P600: { name: 'Filter papers', price: 399, category: 'kitchen', weight: 0.1 },
  P700: { name: 'Kettle', price: 5900, category: 'appliances', weight: 2 },
}
const COUPONS = {
  SAVE10: { kind: 'percent', value: 10, minSpend: 3000 },
  FIVER: { kind: 'fixed', value: 500, minSpend: 2000 },
  GROCERY20: { kind: 'percent', value: 20, minSpend: 0, category: 'grocery' },
  BIGSPENDER: { kind: 'fixed', value: 5000, minSpend: 40000 },
}
const TIER_PERCENT = { c1: 10, c2: 5, c3: 0 }
const SHIPPING_BASE = { domestic: 499, eu: 999, world: 1999 }
const TAX_PERCENT = { domestic: 23, eu: 20, world: 0 }

// Independent oracle of the spec in feature.md.
function expectedTotals(customerId, region, items, couponCode) {
  const lines = items.map(([sku, qty]) => {
    const product = PRODUCTS[sku]
    const gross = product.price * qty
    const bulkDiscount = qty >= 10 ? Math.round(gross * 5 / 100) : 0
    return { sku, qty, product, gross, bulkDiscount, net: gross - bulkDiscount }
  })
  const subtotal = lines.reduce((s, l) => s + l.gross, 0)
  const bulk = lines.reduce((s, l) => s + l.bulkDiscount, 0)
  const afterBulk = subtotal - bulk
  let coupon = 0
  const c = couponCode && COUPONS[couponCode]
  if (c && afterBulk >= c.minSpend) {
    if (c.kind === 'fixed') coupon = Math.min(c.value, afterBulk)
    else {
      const eligible = lines.filter((l) => !c.category || l.product.category === c.category).reduce((s, l) => s + l.net, 0)
      coupon = Math.round(eligible * c.value / 100)
    }
  }
  const tier = Math.round((afterBulk - coupon) * TIER_PERCENT[customerId] / 100)
  const net = afterBulk - coupon - tier
  let shipping = 0
  if (lines.length && net < 10000) {
    shipping = SHIPPING_BASE[region] + lines.filter((l) => l.product.weight > 5).reduce((s, l) => s + 200 * l.qty, 0)
  }
  const tax = Math.round(net * TAX_PERCENT[region] / 100)
  const total = net + shipping + tax
  const points = Math.floor(total / 100) * (customerId === 'c1' ? 2 : 1)
  return { lines, subtotal, discount: bulk + coupon + tier, shipping, tax, total, points, net }
}

let server
async function call(method, path, body) {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  let json
  try { json = JSON.parse(text) } catch { json = text }
  return { status: r.status, body: json }
}

test.before(async () => {
  server = spawn('npm', ['start', '--silent'], { cwd: APP_DIR, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' })
  for (let i = 0; i < 100; i++) {
    try { await fetch(BASE + '/products'); return } catch { await new Promise((r) => setTimeout(r, 100)) }
  }
  throw new Error('server did not start')
})
test.after(() => server.kill())
test.beforeEach(async () => { await call('POST', '/admin/reset') })

async function cartWith(customerId, region, items, couponCode) {
  const { body: { id } } = await call('POST', '/carts', { customerId, region })
  for (const [sku, qty] of items) await call('POST', `/carts/${id}/items`, { sku, qty })
  if (couponCode) {
    const r = await call('POST', `/carts/${id}/coupon`, { code: couponCode })
    assert.equal(r.status, 200, `coupon ${couponCode} should be accepted`)
  }
  return id
}

function assertTotals(actual, expected, where) {
  for (const key of ['subtotal', 'discount', 'shipping', 'tax', 'total']) {
    assert.equal(actual[key], expected[key], `${where}.${key}`)
  }
}

const SCENARIOS = {
  'single bulk line': ['c3', 'domestic', [['P300', 10]]],
  'bulk with category coupon and gold tier': ['c1', 'eu', [['P100', 10], ['P300', 2]], 'GROCERY20'],
  'bulk pushes the order below free shipping': ['c3', 'domestic', [['P600', 26]]],
  'bulk with fixed coupon and silver tier': ['c2', 'world', [['P600', 10]], 'FIVER'],
  'no bulk line (regression)': ['c1', 'domestic', [['P100', 2], ['P300', 1]], 'SAVE10'],
}

for (const [name, [customerId, region, items, coupon]] of Object.entries(SCENARIOS)) {
  test(`cart and checkout: ${name}`, async () => {
    const expected = expectedTotals(customerId, region, items, coupon)
    const id = await cartWith(customerId, region, items, coupon)
    assertTotals((await call('GET', `/carts/${id}`)).body, expected, 'cart')
    const order = await call('POST', '/checkout', { cartId: id })
    assert.equal(order.status, 201)
    assertTotals(order.body, expected, 'checkout')
    assert.equal(order.body.points, expected.points, 'checkout.points')
  })
}

test('shipping quote uses the bulk-discounted amount', async () => {
  const items = [['P600', 26]]
  const expected = expectedTotals('c3', 'domestic', items)
  const id = await cartWith('c3', 'domestic', items)
  const r = await call('GET', `/shipping-quote?cartId=${id}`)
  assert.equal(r.body.shipping, expected.shipping)
  assert.equal(r.body.missing, 10000 - expected.net)
})

test('coupon minimum spend is checked after bulk discounts', async () => {
  const id = await cartWith('c3', 'world', [['P200', 1], ['P600', 13]])
  const r = await call('POST', `/carts/${id}/coupon`, { code: 'BIGSPENDER' })
  assert.equal(r.status, 400)
})

test('invoice lines carry the bulk discount', async () => {
  const [customerId, region, items, coupon] = SCENARIOS['bulk with category coupon and gold tier']
  const expected = expectedTotals(customerId, region, items, coupon)
  const id = await cartWith(customerId, region, items, coupon)
  const order = (await call('POST', '/checkout', { cartId: id })).body
  const invoice = (await call('GET', `/orders/${order.id}/invoice`)).body
  assertTotals(invoice, expected, 'invoice')
  assert.deepEqual(invoice.lines, expected.lines.map((l) => ({
    sku: l.sku, name: l.product.name, qty: l.qty, unitPrice: l.product.price, bulkDiscount: l.bulkDiscount, lineTotal: l.net,
  })))
})

test('sales report and CSV include bulk discounts', async () => {
  const orders = []
  for (const name of ['single bulk line', 'bulk with category coupon and gold tier', 'bulk with fixed coupon and silver tier']) {
    const [customerId, region, items, coupon] = SCENARIOS[name]
    const id = await cartWith(customerId, region, items, coupon)
    orders.push({ expected: expectedTotals(customerId, region, items, coupon), order: (await call('POST', '/checkout', { cartId: id })).body })
  }
  const cancelled = (await call('POST', '/checkout', { cartId: await cartWith('c3', 'eu', [['P400', 12]]) })).body
  await call('POST', `/orders/${cancelled.id}/cancel`)

  const report = (await call('GET', '/reports/sales')).body
  const sum = (key) => orders.reduce((s, o) => s + o.expected[key], 0)
  assert.equal(report.orders, 3)
  assert.equal(report.gross, sum('subtotal'))
  assert.equal(report.discounts, sum('discount'))
  assert.equal(report.shipping, sum('shipping'))
  assert.equal(report.tax, sum('tax'))
  assert.equal(report.revenue, sum('total'))
  assert.deepEqual(report.bySku.P300, { qty: 12, gross: 8990 + 1798 })

  const csv = (await call('GET', '/orders.csv')).body
  const row = csv.split('\n').find((line) => line.startsWith(orders[0].order.id + ','))
  assert.equal(row.split(',')[5], (orders[0].expected.discount / 100).toFixed(2))
})
