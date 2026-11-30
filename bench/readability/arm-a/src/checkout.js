// CHECKOUT
// this is the main pricing logic. if you change something here
// also check cart.js (it shows the same numbers before checkout)
var db = require('./db')
var h = require('./helpers')
var u2 = require('./utils2')
var coupons = require('./coupons')
var loyalty = require('./loyalty')
var inv = require('./inventory')

function doCheckout(cart) {
  if (!cart) return { err: 'no cart', code: 404 }
  if (cart.items.length == 0) return { err: 'cart empty', code: 400 }
  if (cart.done) return { err: 'already checked out', code: 409 }

  var cust = db.gc(cart.cust)
  if (!cust) return { err: 'no customer', code: 400 }

  // copy items with current prices (prices may change later!)
  var items = []
  for (var i = 0; i < cart.items.length; i++) {
    var p = db.gp(cart.items[i].sku)
    items.push({ sku: p.sku, name: p.name, price: p.price, qty: cart.items[i].qty, cat: p.cat, w: p.w })
  }

  var e = inv.checkStock(items)
  if (e) return { err: e, code: 409 }

  var sub = h.sum(items, function (it) { return it.price * it.qty })

  // discounts
  var cd = cart.cpn ? coupons.couponAmt(cart.cpn, items) : 0
  var md = 0
  if (cust.lvl == 2) {
    md = u2.pct(sub - cd, 10)
  } else if (cust.lvl == 1) {
    md = u2.pct(sub - cd, 5)
  }
  var disc = cd + md
  var amt = sub - disc

  // shipping (same as shipping.js but we need it inline for speed)
  var shp = 0
  if (amt < 10000) {
    shp = cart.rg == 'domestic' ? 499 : (cart.rg == 'eu' ? 999 : 1999)
    items.forEach(function (it) {
      if (it.w > 5) shp = shp + 200 * it.qty
    })
  }

  // VAT
  var t = 0
  if (cart.rg == 'domestic') t = Math.round(amt * 23 / 100)
  if (cart.rg == 'eu') t = Math.round(amt * 20 / 100)

  var total = amt + shp + t

  inv.take(items)
  var pts = loyalty.award(cust, total)

  var o = {
    id: db.nextOrderId(),
    cartId: cart.id,
    cust: cust.id,
    rg: cart.rg,
    tier: cust.lvl,
    cpn: cart.cpn,
    items: items,
    subtotal: sub,
    discount: disc,
    shipping: shp,
    tax: t,
    total: total,
    points: pts,
    status: 'paid',
    at: h.now()
  }
  db.DB.ords.push(o)
  cart.done = true
  return { order: o }
}

function cancel(id) {
  var o = db.findOrder(id)
  if (!o) return { err: 'not found', code: 404 }
  if (o.status == 'cancelled') return { err: 'already cancelled', code: 409 }
  o.status = 'cancelled'
  inv.giveBack(o.items)
  loyalty.revoke(db.gc(o.cust), o.points)
  return { order: o }
}

module.exports = { doCheckout: doCheckout, cancel: cancel }
