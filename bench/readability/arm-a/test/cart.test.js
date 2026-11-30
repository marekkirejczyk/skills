var test = require('node:test')
var assert = require('assert')
var cp = require('child_process')
var path = require('path')

var PORT = 4101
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

test('test1', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  assert.equal(r.status, 201)
  var id = r.body.id
  r = await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 2 })
  assert.equal(r.status, 200)
  await sleep(100)
  r = await call('GET', '/carts/' + id)
  assert.equal(r.body.subtotal, 1798)
  assert.equal(r.body.discount, 0)
  assert.equal(r.body.shipping, 499)
  assert.equal(r.body.tax, 414)
  assert.equal(r.body.total, 1798 + 499 + 414)
})

test('test2', async function () {
  var r = await call('POST', '/carts', { customerId: 'c1', region: 'eu' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P100', qty: 2 })
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 1 })
  await sleep(100)
  r = await call('GET', '/carts/' + id)
  // gold 10%
  assert.equal(r.body.subtotal, 5897)
  assert.equal(r.body.discount, 590)
  assert.equal(r.body.shipping, 999)
  assert.equal(r.body.tax, 1061)
  assert.equal(r.body.total, 5307 + 999 + 1061)
})

test('test3', async function () {
  var r = await call('POST', '/carts', { customerId: 'c2', region: 'world' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P200', qty: 1 })
  await sleep(100)
  r = await call('GET', '/carts/' + id)
  assert.equal(r.body.subtotal, 34900)
  assert.equal(r.body.discount, 1745)
  assert.equal(r.body.shipping, 0)
  assert.equal(r.body.tax, 0)
  assert.equal(r.body.total, 33155)
})

test('test4', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P100', qty: 1 })
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 1 })
  r = await call('POST', '/carts/' + id + '/coupon', { code: 'grocery20' })
  assert.equal(r.status, 200)
  await sleep(100)
  r = await call('GET', '/carts/' + id)
  assert.equal(r.body.discount, 500)
  assert.equal(r.body.coupon, 'GROCERY20')
})

test('test5', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 1 })
  r = await call('POST', '/carts/' + id + '/coupon', { code: 'SAVE10' })
  assert.equal(r.status, 400)
  r = await call('POST', '/carts/' + id + '/coupon', { code: 'NOPE' })
  assert.equal(r.status, 400)
})

test('test6', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  var id = r.body.id
  r = await call('POST', '/carts/' + id + '/items', { sku: 'P500', qty: 16 })
  assert.equal(r.status, 409)
  r = await call('POST', '/carts/' + id + '/items', { sku: 'P999', qty: 1 })
  assert.equal(r.status, 404)
  r = await call('POST', '/carts/' + id + '/items', { sku: 'P500', qty: 0 })
  assert.equal(r.status, 400)
})

test('test7', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P500', qty: 1 })
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 1 })
  r = await call('DELETE', '/carts/' + id + '/items/P500')
  assert.equal(r.body.items.length, 1)
  assert.equal(r.body.subtotal, 899)
})

test('test8', async function () {
  var r = await call('POST', '/carts', { customerId: 'nobody', region: 'domestic' })
  assert.equal(r.status, 400)
  r = await call('POST', '/carts', { customerId: 'c1', region: 'mars' })
  assert.equal(r.status, 400)
})

test('heavy shipping', async function () {
  var r = await call('POST', '/carts', { customerId: 'c3', region: 'domestic' })
  var id = r.body.id
  await call('POST', '/carts/' + id + '/items', { sku: 'P300', qty: 1 })
  await call('POST', '/carts/' + id + '/items', { sku: 'P600', qty: 2 })
  r = await call('GET', '/shipping-quote?cartId=' + id)
  assert.equal(r.body.shipping, 499)
  assert.equal(r.body.missing, 10000 - 1697)
})
