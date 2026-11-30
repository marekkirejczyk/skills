var test = require('node:test')
var assert = require('assert')
var cp = require('child_process')
var path = require('path')

var PORT = 4103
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
  await sleep(800)
})
test.after(function () { srv.kill() })
test.beforeEach(async function () {
  await call('POST', '/admin/reset')
  await sleep(200)
})

async function order(cust, rg, items, code) {
  var r = await call('POST', '/carts', { customerId: cust, region: rg })
  var id = r.body.id
  for (var i = 0; i < items.length; i++) {
    await call('POST', '/carts/' + id + '/items', { sku: items[i][0], qty: items[i][1] })
  }
  if (code) await call('POST', '/carts/' + id + '/coupon', { code: code })
  await sleep(50)
  r = await call('POST', '/checkout', { cartId: id })
  return r.body
}

test('invoice matches order', async function () {
  var o = await order('c2', 'eu', [['P400', 3], ['P600', 4]], 'GROCERY20')
  var r = await call('GET', '/orders/' + o.id + '/invoice')
  assert.equal(r.status, 200)
  assert.equal(r.body.orderId, o.id)
  assert.equal(r.body.lines.length, 2)
  assert.deepEqual(r.body.lines[0], { sku: 'P400', name: 'Tea sampler', qty: 3, unitPrice: 1599, lineTotal: 4797 })
  assert.equal(r.body.subtotal, o.subtotal)
  assert.equal(r.body.discount, o.discount)
  assert.equal(r.body.shipping, o.shipping)
  assert.equal(r.body.tax, o.tax)
  assert.equal(r.body.total, o.total)
})

test('invoice text', async function () {
  var o = await order('c3', 'domestic', [['P300', 1]])
  var r = await call('GET', '/orders/' + o.id + '/invoice?format=text')
  assert.ok(r.body.indexOf('INVOICE ' + o.id) == 0)
  assert.ok(r.body.indexOf('1 x Mug @ 8.99 = 8.99') > 0)
  assert.ok(r.body.indexOf('TOTAL: ' + (o.total / 100).toFixed(2)) > 0)
})

test('invoice 404', async function () {
  var r = await call('GET', '/orders/O1/invoice')
  assert.equal(r.status, 404)
})

test('sales report', async function () {
  var a = await order('c1', 'domestic', [['P100', 2], ['P300', 1]], 'SAVE10')
  var b = await order('c2', 'world', [['P200', 1]], 'BIGSPENDER')
  var c = await order('c3', 'eu', [['P300', 2]])
  await call('POST', '/orders/' + c.id + '/cancel')
  await sleep(100)
  var r = await call('GET', '/reports/sales')
  assert.equal(r.body.orders, 2)
  assert.equal(r.body.gross, a.subtotal + b.subtotal)
  assert.equal(r.body.discounts, a.discount + b.discount)
  assert.equal(r.body.shipping, a.shipping + b.shipping)
  assert.equal(r.body.tax, a.tax + b.tax)
  assert.equal(r.body.revenue, a.total + b.total)
  assert.deepEqual(r.body.bySku.P100, { qty: 2, gross: 4998 })
  var t = await call('GET', '/reports/top?limit=1')
  assert.equal(t.body[0].sku, 'P200')
})

test('csv', async function () {
  var a = await order('c3', 'domestic', [['P300', 1]])
  var r = await call('GET', '/orders.csv')
  var lines = r.body.trim().split('\n')
  assert.equal(lines.length, 2)
  assert.ok(lines[1].indexOf(a.id + ',c3,domestic,paid,8.99') == 0)
})

test('products', async function () {
  var r = await call('GET', '/products?cat=appliances&sort=price')
  assert.deepEqual(r.body.map(function (p) { return p.sku }), ['P700', 'P500', 'P200'])
  r = await call('GET', '/products?q=tea')
  assert.equal(r.body.length, 1)
  r = await call('GET', '/products/NOPE')
  assert.equal(r.status, 404)
  r = await call('POST', '/admin/restock', { sku: 'P100', qty: 5 })
  assert.equal(r.status, 200)
})
