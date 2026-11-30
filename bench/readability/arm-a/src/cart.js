var db = require('./db')
var h = require('./helpers')
var shipping = require('./shipping')
var tax = require('./tax')

function newCart(cust, rg) {
  var id = db.nextId()
  db.DB.carts[id] = { id: id, cust: cust, rg: rg, items: [], cpn: null, created: h.now() }
  return db.DB.carts[id]
}

function getCart(id) {
  return db.DB.carts[id] || null
}

// add to cart. if already there increase qty
function add(cart, sku, qty) {
  var p = db.gp(sku)
  if (!p) return 'no such product'
  var found = false
  for (var i = 0; i < cart.items.length; i++) {
    if (cart.items[i].sku == sku) {
      if (cart.items[i].qty + qty > p.stock) return 'not enough stock'
      cart.items[i].qty += qty
      found = true
    }
  }
  if (!found) {
    if (qty > p.stock) return 'not enough stock'
    cart.items.push({ sku: sku, qty: qty })
  }
  return null
}

function remove(cart, sku) {
  var x = []
  for (var i = 0; i < cart.items.length; i++) {
    if (cart.items[i].sku != sku) x.push(cart.items[i])
  }
  cart.items = x
}

// calculate the totals of the cart
function calc(cart) {
  var lines = []
  var subtotal = 0
  for (var i = 0; i < cart.items.length; i++) {
    var p = db.gp(cart.items[i].sku)
    var l = { sku: p.sku, name: p.name, qty: cart.items[i].qty, price: p.price, cat: p.cat, w: p.w }
    l.total = l.price * l.qty
    subtotal += l.total
    lines.push(l)
  }

  // coupon
  var d1 = 0
  if (cart.cpn) {
    var c = db.getCoupon(cart.cpn)
    if (c && subtotal >= c.min) {
      if (c.t == 'f') d1 = Math.min(c.v, subtotal)
      else {
        var b = 0
        lines.forEach(function (l) { if (!c.cat || c.cat == l.cat) b += l.total })
        d1 = h.r(b * c.v / 100)
      }
    }
  }

  // member discount
  var d2 = 0
  var cu = db.gc(cart.cust)
  if (cu) {
    if (cu.lvl == 2) d2 = h.r((subtotal - d1) * 10 / 100)
    if (cu.lvl == 1) d2 = h.r((subtotal - d1) * 5 / 100)
  }

  var net = subtotal - d1 - d2
  var sh = shipping.ship(lines, cart.rg, net)
  var tx = tax.taxFor(net, cart.rg)
  return {
    id: cart.id,
    items: lines.map(function (l) { return { sku: l.sku, name: l.name, qty: l.qty, price: l.price, total: l.total } }),
    subtotal: subtotal,
    discount: d1 + d2,
    shipping: sh,
    tax: tx,
    total: net + sh + tx,
    coupon: cart.cpn
  }
}

module.exports = { newCart: newCart, getCart: getCart, add: add, remove: remove, calc: calc }
