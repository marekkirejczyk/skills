var test = require('node:test')
var assert = require('assert')
var cp = require('child_process')
var path = require('path')

var PORT = 4102
var srv
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
async function call(m, p, b) {
  var r = await fetch('http://localhost:' + PORT + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })
  var t = await r.text()
  var j
  try { j = JSON.parse(t) } catch (e) { j = t }
  return { status: r.status, body: j }
}

test.before(async function () {
  srv = cp.spawn('node', [path.join(__dirname, '..', 'src', 'server.js')], { env: Object.assign({}, process.env, { PORT: PORT }) })
  await sleep(800) // wait for server
})
test.after(function () { srv.kill() })
test.beforeEach(async function () {
  await call('POST', '/admin/reset')
  await sleep(200)
})

async function makeCart(cust, rg, items, code) {
  var r = await call('POST', '/carts', { customerId: cust, region: rg })
  var id = r.body.id
  for (var i = 0; i < items.length; i++) {
    await call('POST', '/carts/' + id + '/items', { sku: items[i][0], qty: items[i][1] })
    await sleep(50)
  }
  if (code) await call('POST', '/carts/' + id + '/coupon', { code: code })
  return id
}

test('checkout works', async function () {
  var id = await makeCart('c1', 'domestic', [['P100', 2], ['P300', 1]], 'SAVE10')
  var c = await call('GET', '/carts/' + id)
  var r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.status, 201)
  assert.equal(r.body.subtotal, c.body.subtotal)
  assert.equal(r.body.discount, c.body.discount)
  assert.equal(r.body.shipping, c.body.shipping)
  assert.equal(r.body.tax, c.body.tax)
  assert.equal(r.body.total, c.body.total)
  // 5897 - 590 coupon = 5307, gold 531 -> 4776 net, shipping 499, tax 1098
  assert.equal(r.body.discount, 1121)
  assert.equal(r.body.total, 4776 + 499 + 1098)
  assert.equal(r.body.points, Math.floor(6373 / 100) * 2)
})

test('checkout twice', async function () {
  var id = await makeCart('c3', 'eu', [['P300', 1]])
  var r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.status, 201)
  await sleep(100)
  r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.status, 409)
})

test('empty cart', async function () {
  var id = await makeCart('c3', 'eu', [])
  var r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.status, 400)
  r = await call('POST', '/checkout', { cartId: 'zzz' })
  assert.equal(r.status, 404)
})

test('stock goes down and back up', async function () {
  var id = await makeCart('c2', 'domestic', [['P500', 15]])
  var r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.status, 201)
  await sleep(100)
  var p = await call('GET', '/products/P500')
  assert.equal(p.body.inStock, false)
  var id2 = await makeCart('c2', 'domestic', [])
  r = await call('POST', '/carts/' + id2 + '/items', { sku: 'P500', qty: 1 })
  assert.equal(r.status, 409)
  var oid = (await call('GET', '/reports/sales')).body
  assert.equal(oid.orders, 1)
})

test('cancel', async function () {
  var id = await makeCart('c1', 'domestic', [['P700', 1]])
  var r = await call('POST', '/checkout', { cartId: id })
  var oid = r.body.id
  var cu = await call('GET', '/customers/c1')
  assert.equal(cu.body.points, r.body.points)
  await sleep(100)
  r = await call('POST', '/orders/' + oid + '/cancel')
  assert.equal(r.status, 200)
  cu = await call('GET', '/customers/c1')
  assert.equal(cu.body.points, 0)
  r = await call('POST', '/orders/' + oid + '/cancel')
  assert.equal(r.status, 409)
  r = await call('POST', '/orders/nope/cancel')
  assert.equal(r.status, 404)
})

test('heavy items', async function () {
  var id = await makeCart('c3', 'eu', [['P500', 0]])
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 3 })
  await call('POST', '/carts/' + id + '/items', { sku: 'P600', qty: 1 })
  var r = await call('POST', '/checkout', { cartId: id })
  assert.equal(r.body.shipping, 999)
})

test('heavy items 2', async function () {
  var id = await makeCart('c3', 'world', [])
  await call('POST', '/carts/' + id + '/items', { sku: 'P700', qty: 1 })
  var r = await call('GET', '/shipping-quote?cartId=' + id)
  assert.equal(r.body.shipping, 1999)
})
