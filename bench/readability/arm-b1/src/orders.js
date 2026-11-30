// The pricing rules here are repeated in cart.js, invoice.js, reports.js and the
// shipping quote in app.js: a change to one must be made to all of them.
var db = require('./db')
var clock = require('./clock')
var money = require('./money')
var coupons = require('./coupons')
var loyalty = require('./loyalty')
var inventory = require('./inventory')

function placeOrder(cart, now = clock.nowIso) {
  if (!cart) return { error: 'no cart', status: 404 }
  if (cart.items.length == 0) return { error: 'cart empty', status: 400 }
  if (cart.isCheckedOut) return { error: 'already checked out', status: 409 }

  var customer = db.findCustomer(cart.customerId)
  if (!customer) return { error: 'no customer', status: 400 }

  // the order keeps today's prices, because catalogue prices may change later
  var items = []
  for (var i = 0; i < cart.items.length; i++) {
    var product = db.findProduct(cart.items[i].sku)
    items.push({ sku: product.sku, name: product.name, price: product.price, qty: cart.items[i].qty, category: product.cat, weight: product.w })
  }

  var stockError = inventory.stockError(items)
  if (stockError) return { error: stockError, status: 409 }

  var subtotal = money.sum(items, function (item) { return item.price * item.qty })

  var couponDiscount = cart.couponCode ? coupons.couponDiscount(cart.couponCode, items) : 0
  var tierDiscount = 0
  if (customer.lvl == 2) {
    tierDiscount = money.roundedPercent(subtotal - couponDiscount, 10)
  } else if (customer.lvl == 1) {
    tierDiscount = money.roundedPercent(subtotal - couponDiscount, 5)
  }
  var discount = couponDiscount + tierDiscount
  var discountedSubtotal = subtotal - discount

  var shippingCost = 0
  if (discountedSubtotal < 10000) {
    shippingCost = cart.region == 'domestic' ? 499 : (cart.region == 'eu' ? 999 : 1999)
    items.forEach(function (item) {
      if (item.weight > 5) shippingCost = shippingCost + 200 * item.qty
    })
  }

  var tax = 0
  if (cart.region == 'domestic') tax = Math.round(discountedSubtotal * 23 / 100)
  if (cart.region == 'eu') tax = Math.round(discountedSubtotal * 20 / 100)

  var total = discountedSubtotal + shippingCost + tax

  inventory.takeStock(items)
  var points = loyalty.awardPoints(customer, total)

  var order = {
    id: db.nextOrderId(),
    cartId: cart.id,
    customerId: customer.id,
    region: cart.region,
    tierLevel: customer.lvl,
    couponCode: cart.couponCode,
    items: items,
    subtotal: subtotal,
    discount: discount,
    shipping: shippingCost,
    tax: tax,
    total: total,
    points: points,
    status: 'paid',
    placedAt: now()
  }
  db.DB.orders.push(order)
  cart.isCheckedOut = true
  return { order: order }
}

function cancelOrder(id) {
  var order = db.findOrder(id)
  if (!order) return { error: 'not found', status: 404 }
  if (order.status == 'cancelled') return { error: 'already cancelled', status: 409 }
  order.status = 'cancelled'
  inventory.returnStock(order.items)
  loyalty.revokePoints(db.findCustomer(order.customerId), order.points)
  return { order: order }
}

module.exports = { placeOrder: placeOrder, cancelOrder: cancelOrder }
