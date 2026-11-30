const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const db = require('../../src/db')
const { placeOrder, cancelOrder } = require('../../src/orders')
const { NOW, clock, freshShop, addProduct, cartWith } = require('../support/shop')

function pricesOf({ order }) {
  return { subtotal: order.subtotal, discount: order.discount, shipping: order.shipping, tax: order.tax, total: order.total }
}

describe('orders', () => {
  let shop
  beforeEach(() => { shop = freshShop() })

  describe('placeOrder', () => {
    it('a gold customer with a percent coupon', () => {
      const customerCart = cartWith('c1', 'domestic', [['P100', 2], ['P300', 1]], 'SAVE10')

      const result = placeOrder(customerCart, clock)

      const order = {
        id: 'O1000',
        cartId: 'k1',
        customerId: 'c1',
        region: 'domestic',
        tierLevel: 2,
        couponCode: 'SAVE10',
        items: [
          { sku: 'P100', name: 'Coffee beans 1kg', price: 2499, qty: 2, category: 'grocery', weight: 1 },
          { sku: 'P300', name: 'Mug', price: 899, qty: 1, category: 'kitchen', weight: 0.4 },
        ],
        subtotal: 5897,
        discount: 1121,
        shipping: 499,
        tax: 1098,
        total: 6373,
        points: 126,
        status: 'paid',
        placedAt: NOW,
      }
      assert.deepEqual(result, { order })
      assert.deepEqual(shop.orders, [order])
      assert.equal(customerCart.isCheckedOut, true)
      assert.deepEqual([db.findProduct('P100').stock, db.findProduct('P300').stock], [98, 199])
      assert.equal(db.findCustomer('c1').pts, 126)
    })

    it('no cart', () => {
      assert.deepEqual(placeOrder(null, clock), { error: 'no cart', status: 404 })
    })

    it('an empty cart', () => {
      assert.deepEqual(placeOrder(cartWith('c3', 'domestic', []), clock), { error: 'cart empty', status: 400 })
    })

    it('a cart already checked out', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 1]])
      placeOrder(customerCart, clock)

      assert.deepEqual(placeOrder(customerCart, clock), { error: 'already checked out', status: 409 })
      assert.equal(shop.orders.length, 1)
    })

    it('a customer who no longer exists', () => {
      assert.deepEqual(placeOrder(cartWith('ghost', 'domestic', [['P300', 1]]), clock), { error: 'no customer', status: 400 })
    })

    it('stock sold out since the cart was filled', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 1], ['P500', 2]])
      db.findProduct('P500').stock = 1

      assert.deepEqual(placeOrder(customerCart, clock), { error: 'not enough stock for P500', status: 409 })
      assert.deepEqual(shop.orders, [])
      assert.deepEqual([db.findProduct('P300').stock, db.findProduct('P500').stock], [200, 1])
      assert.equal(customerCart.isCheckedOut, undefined)
    })

    it('a silver customer to the eu', () => {
      assert.deepEqual(pricesOf(placeOrder(cartWith('c2', 'eu', [['P300', 1]]), clock)), { subtotal: 899, discount: 45, shipping: 999, tax: 171, total: 2024 })
    })

    it('a basic customer to the world', () => {
      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'world', [['P300', 1]]), clock)), { subtotal: 899, discount: 0, shipping: 1999, tax: 0, total: 2898 })
    })

    it('a fixed coupon', () => {
      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'domestic', [['P100', 1]], 'FIVER'), clock)), { subtotal: 2499, discount: 500, shipping: 499, tax: 460, total: 2958 })
    })

    it('a category coupon', () => {
      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'domestic', [['P100', 1], ['P300', 1]], 'GROCERY20'), clock)), { subtotal: 3398, discount: 500, shipping: 499, tax: 667, total: 4064 })
    })

    it('one cent below free shipping', () => {
      addProduct({ sku: 'T1', price: 9999 })

      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'world', [['T1', 1]]), clock)), { subtotal: 9999, discount: 0, shipping: 1999, tax: 0, total: 11998 })
    })

    it('exactly at free shipping', () => {
      addProduct({ sku: 'T1', price: 10000 })

      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'world', [['T1', 1]]), clock)), { subtotal: 10000, discount: 0, shipping: 0, tax: 0, total: 10000 })
    })

    it('an item of exactly 5 kg', () => {
      addProduct({ sku: 'T1', price: 1000, w: 5 })

      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'world', [['T1', 2]]), clock)), { subtotal: 2000, discount: 0, shipping: 1999, tax: 0, total: 3999 })
    })

    it('two items just over 5 kg', () => {
      addProduct({ sku: 'T1', price: 1000, w: 5.1 })

      assert.deepEqual(pricesOf(placeOrder(cartWith('c3', 'world', [['T1', 2]]), clock)), { subtotal: 2000, discount: 0, shipping: 2399, tax: 0, total: 4399 })
    })
  })

  describe('cancelOrder', () => {
    it('a paid order', () => {
      const { order } = placeOrder(cartWith('c1', 'domestic', [['P700', 1]]), clock)

      const result = cancelOrder(order.id)

      assert.deepEqual(result, { order: Object.assign({}, order, { status: 'cancelled' }) })
      assert.equal(shop.orders[0].status, 'cancelled')
      assert.equal(db.findProduct('P700').stock, 30)
      assert.equal(db.findCustomer('c1').pts, 0)
    })

    it('an order whose customer no longer exists', () => {
      shop.orders.push({ id: 'O1', customerId: 'ghost', items: [{ sku: 'P700', qty: 1 }], points: 5, status: 'paid' })

      assert.deepEqual(cancelOrder('O1'), { order: { id: 'O1', customerId: 'ghost', items: [{ sku: 'P700', qty: 1 }], points: 5, status: 'cancelled' } })
      assert.equal(db.findProduct('P700').stock, 31)
    })

    it('an unknown order', () => {
      assert.deepEqual(cancelOrder('nope'), { error: 'not found', status: 404 })
    })

    it('an order cancelled twice', () => {
      const { order } = placeOrder(cartWith('c1', 'domestic', [['P700', 1]]), clock)
      cancelOrder(order.id)

      assert.deepEqual(cancelOrder(order.id), { error: 'already cancelled', status: 409 })
      assert.equal(db.findProduct('P700').stock, 30)
    })
  })
})
