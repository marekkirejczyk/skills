var db = require('./db')
var clock = require('./clock')
var shipping = require('./shipping')
var tax = require('./tax')

function createCart(customerId, region, now = clock.nowIso) {
  var id = db.nextCartId()
  db.DB.carts[id] = { id: id, customerId: customerId, region: region, items: [], couponCode: null, createdAt: now() }
  return db.DB.carts[id]
}

function findCart(id) {
  return db.DB.carts[id] || null
}

function addItem(cart, sku, qty) {
  var product = db.findProduct(sku)
  if (!product) return 'no such product'
  var isAlreadyInCart = false
  for (var i = 0; i < cart.items.length; i++) {
    if (cart.items[i].sku == sku) {
      if (cart.items[i].qty + qty > product.stock) return 'not enough stock'
      cart.items[i].qty += qty
      isAlreadyInCart = true
    }
  }
  if (!isAlreadyInCart) {
    if (qty > product.stock) return 'not enough stock'
    cart.items.push({ sku: sku, qty: qty })
  }
  return null
}

function removeItem(cart, sku) {
  var remainingItems = []
  for (var i = 0; i < cart.items.length; i++) {
    if (cart.items[i].sku != sku) remainingItems.push(cart.items[i])
  }
  cart.items = remainingItems
}

function priceCart(cart) {
  var lines = []
  var subtotal = 0
  for (var i = 0; i < cart.items.length; i++) {
    var product = db.findProduct(cart.items[i].sku)
    var line = { sku: product.sku, name: product.name, qty: cart.items[i].qty, price: product.price, category: product.cat, weight: product.w }
    line.total = line.price * line.qty
    subtotal += line.total
    lines.push(line)
  }

  var couponDiscount = 0
  if (cart.couponCode) {
    var coupon = db.findCoupon(cart.couponCode)
    if (coupon && subtotal >= coupon.min) {
      if (coupon.t == 'f') couponDiscount = Math.min(coupon.v, subtotal)
      else {
        var eligibleSubtotal = 0
        lines.forEach(function (line) { if (!coupon.cat || coupon.cat == line.category) eligibleSubtotal += line.total })
        couponDiscount = Math.round(eligibleSubtotal * coupon.v / 100)
      }
    }
  }

  var tierDiscount = 0
  var customer = db.findCustomer(cart.customerId)
  if (customer) {
    if (customer.lvl == 2) tierDiscount = Math.round((subtotal - couponDiscount) * 10 / 100)
    if (customer.lvl == 1) tierDiscount = Math.round((subtotal - couponDiscount) * 5 / 100)
  }

  var discountedSubtotal = subtotal - couponDiscount - tierDiscount
  var shippingCost = shipping.shippingCost(lines, cart.region, discountedSubtotal)
  var taxAmount = tax.taxFor(discountedSubtotal, cart.region)
  return {
    id: cart.id,
    items: lines.map(function (line) { return { sku: line.sku, name: line.name, qty: line.qty, price: line.price, total: line.total } }),
    subtotal: subtotal,
    discount: couponDiscount + tierDiscount,
    shipping: shippingCost,
    tax: taxAmount,
    total: discountedSubtotal + shippingCost + taxAmount,
    coupon: cart.couponCode
  }
}

module.exports = { createCart: createCart, findCart: findCart, addItem: addItem, removeItem: removeItem, priceCart: priceCart }
