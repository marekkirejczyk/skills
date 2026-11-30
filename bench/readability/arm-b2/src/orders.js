var db = require('./db')
var clock = require('./clock')
var pricing = require('./pricing')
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

  var prices = pricing.priceItems({ items: items, coupon: db.findCoupon(cart.couponCode), tierLevel: customer.lvl, region: cart.region })

  inventory.takeStock(items)
  var points = loyalty.awardPoints(customer, prices.total)

  var order = {
    id: db.nextOrderId(),
    cartId: cart.id,
    customerId: customer.id,
    region: cart.region,
    tierLevel: customer.lvl,
    couponCode: cart.couponCode,
    items: items,
    subtotal: prices.subtotal,
    discount: prices.discount,
    shipping: prices.shipping,
    tax: prices.tax,
    total: prices.total,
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
