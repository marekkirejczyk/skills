const db = require('../../src/db')
const cart = require('../../src/cart')

const NOW = '2026-11-30T12:00:00.000Z'
const clock = () => NOW

function freshShop() {
  db.resetToSeedData()
  return db.DB
}

function addProduct(product) {
  const row = Object.assign({ sku: 'T1', name: 'Test item', price: 1000, cat: 'tools', w: 1, stock: 10 }, product)
  db.DB.products.push(row)
  return row
}

function addCoupon(code, coupon) {
  db.DB.coupons[code] = coupon
}

// a cart as if its items and coupon had been added through the routes
function cartWith(customerId, region, items, couponCode) {
  const customerCart = cart.createCart(customerId, region, clock)
  customerCart.items = items.map(([sku, qty]) => ({ sku, qty }))
  customerCart.couponCode = couponCode || null
  return customerCart
}

function orderRow(order) {
  return Object.assign({ id: 'O1000', cartId: 'k1', customerId: 'c3', region: 'domestic', tierLevel: 0, couponCode: null, items: [], status: 'paid', placedAt: NOW }, order)
}

function addOrder(order) {
  const row = orderRow(order)
  db.DB.orders.push(row)
  return row
}

module.exports = { NOW, clock, freshShop, addProduct, addCoupon, cartWith, orderRow, addOrder }
