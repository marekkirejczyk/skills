var http = require('http')
var url = require('url')
var db = require('./db')
var h = require('./helpers')
var u2 = require('./utils2')
var cart = require('./cart')
var checkout = require('./checkout')
var coupons = require('./coupons')
var invoice = require('./invoice')
var reports = require('./reports')
var mgr = require('./mgr')
var inv = require('./inventory')

function send(res, code, data) {
  if (typeof data == 'string') {
    res.writeHead(code, { 'Content-Type': 'text/plain' })
    res.end(data)
    return
  }
  res.writeHead(code, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

function body(req, cb) {
  var b = ''
  req.on('data', function (d) { b += d })
  req.on('end', function () {
    if (!b) return cb(null, {})
    try { cb(null, JSON.parse(b)) } catch (e) { cb(e) }
  })
}

function handle(req, res) {
  var u = url.parse(req.url, true)
  var p = u.pathname
  var parts = p.split('/').filter(function (x) { return x })
  var m = req.method

  // products
  if (m == 'GET' && p == '/products') return send(res, 200, mgr.listProducts(u.query))
  if (m == 'GET' && parts[0] == 'products' && parts.length == 2) {
    var pr = db.gp(parts[1])
    if (!pr) return send(res, 404, { error: 'not found' })
    return send(res, 200, mgr.pub(pr))
  }

  // carts
  if (m == 'POST' && p == '/carts') {
    return body(req, function (err, d) {
      if (err) return send(res, 400, { error: 'bad json' })
      if (!db.gc(d.customerId)) return send(res, 400, { error: 'unknown customer' })
      if (!h.okRegion(d.region)) return send(res, 400, { error: 'bad region' })
      var c = cart.newCart(d.customerId, d.region)
      send(res, 201, { id: c.id })
    })
  }
  if (parts[0] == 'carts' && parts.length >= 2) {
    var ct = cart.getCart(parts[1])
    if (!ct) return send(res, 404, { error: 'no cart' })
    if (m == 'GET' && parts.length == 2) return send(res, 200, cart.calc(ct))
    if (m == 'POST' && parts[2] == 'items') {
      return body(req, function (err, d) {
        if (err) return send(res, 400, { error: 'bad json' })
        if (ct.done) return send(res, 409, { error: 'cart closed' })
        if (!h.isPosInt(d.qty)) return send(res, 400, { error: 'bad qty' })
        var e = cart.add(ct, d.sku, d.qty)
        if (e == 'no such product') return send(res, 404, { error: e })
        if (e) return send(res, 409, { error: e })
        send(res, 200, cart.calc(ct))
      })
    }
    if (m == 'DELETE' && parts[2] == 'items' && parts[3]) {
      cart.remove(ct, parts[3])
      return send(res, 200, cart.calc(ct))
    }
    if (m == 'POST' && parts[2] == 'coupon') {
      return body(req, function (err, d) {
        if (err) return send(res, 400, { error: 'bad json' })
        var t = cart.calc(ct)
        var e = coupons.check(d.code, t.subtotal)
        if (e) return send(res, 400, { error: e })
        ct.cpn = d.code.toUpperCase()
        send(res, 200, cart.calc(ct))
      })
    }
  }

  // quick shipping quote for the frontend widget
  if (m == 'GET' && p == '/shipping-quote') {
    var c2 = cart.getCart(u.query.cartId)
    if (!c2) return send(res, 404, { error: 'no cart' })
    var tot = cart.calc(c2)
    var amount = tot.subtotal - tot.discount
    var q = 0
    if (c2.items.length > 0 && amount < 10000) {
      q = c2.rg == 'domestic' ? 499 : c2.rg == 'eu' ? 999 : 1999
      c2.items.forEach(function (it) {
        var pp = db.gp(it.sku)
        if (pp.w > 5) q += 200 * it.qty
      })
    }
    return send(res, 200, { shipping: q, freeFrom: 10000, missing: amount >= 10000 ? 0 : 10000 - amount })
  }

  if (m == 'POST' && p == '/checkout') {
    return body(req, function (err, d) {
      if (err) return send(res, 400, { error: 'bad json' })
      var r = checkout.doCheckout(cart.getCart(d.cartId))
      if (r.err) return send(res, r.code, { error: r.err })
      var o = r.order
      send(res, 201, { id: o.id, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, tax: o.tax, total: o.total, points: o.points })
    })
  }

  if (parts[0] == 'orders' && m == 'POST' && parts[2] == 'cancel') {
    var r2 = checkout.cancel(parts[1])
    if (r2.err) return send(res, r2.code, { error: r2.err })
    return send(res, 200, { id: r2.order.id, status: r2.order.status })
  }
  if (parts[0] == 'orders' && m == 'GET' && parts[2] == 'invoice') {
    var o2 = db.findOrder(parts[1])
    if (!o2) return send(res, 404, { error: 'not found' })
    var i2 = invoice.build(o2)
    if (u.query.format == 'text') return send(res, 200, invoice.asText(i2))
    delete i2.customer
    return send(res, 200, i2)
  }
  if (m == 'GET' && p == '/orders.csv') return send(res, 200, mgr.ordersCsv())

  if (m == 'GET' && parts[0] == 'customers' && parts[1]) {
    var cu = mgr.customer(parts[1])
    if (!cu) return send(res, 404, { error: 'not found' })
    return send(res, 200, cu)
  }

  if (m == 'GET' && p == '/reports/sales') return send(res, 200, reports.sales())
  if (m == 'GET' && p == '/reports/top') return send(res, 200, reports.topProducts(Number(u.query.limit) || 5))

  if (m == 'POST' && p == '/admin/restock') {
    return body(req, function (err, d) {
      if (err) return send(res, 400, { error: 'bad json' })
      if (!h.isPosInt(d.qty)) return send(res, 400, { error: 'bad qty' })
      var e = inv.restock(d.sku, d.qty)
      if (e) return send(res, 404, { error: e })
      send(res, 200, mgr.pub(db.gp(d.sku)))
    })
  }
  if (m == 'POST' && p == '/admin/reset') {
    db.load()
    return send(res, 200, { ok: true })
  }

  send(res, 404, { error: 'not found' })
}

var srv = http.createServer(function (req, res) {
  try { handle(req, res) } catch (e) {
    console.log('ERR', e)
    send(res, 500, { error: 'internal' })
  }
})

var port = process.env.PORT || 3000
srv.listen(port, function () { console.log('listening on ' + port) })
