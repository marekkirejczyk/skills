var db = require('./db')
var clock = require('./clock')
var pricing = require('./pricing')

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
  for (var i = 0; i < cart.items.length; i++) {
    var product = db.findProduct(cart.items[i].sku)
    var line = { sku: product.sku, name: product.name, qty: cart.items[i].qty, price: product.price, category: product.cat, weight: product.w }
    line.total = pricing.lineTotal(line)
    lines.push(line)
  }

  var customer = db.findCustomer(cart.customerId)
  var prices = pricing.priceItems({ items: lines, coupon: db.findCoupon(cart.couponCode), tierLevel: customer ? customer.lvl : 0, region: cart.region })
  return {
    id: cart.id,
    items: lines.map(function (line) { return { sku: line.sku, name: line.name, qty: line.qty, price: line.price, total: line.total } }),
    subtotal: prices.subtotal,
    discount: prices.discount,
    shipping: prices.shipping,
    tax: prices.tax,
    total: prices.total,
    coupon: cart.couponCode
  }
}

module.exports = { createCart: createCart, findCart: findCart, addItem: addItem, removeItem: removeItem, priceCart: priceCart }
