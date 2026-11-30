const { describe, it, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { startApp, resetShop, openCart, placeOrder } = require('../support/app')

describe('orders routes', () => {
  let app
  before(async () => { app = await startApp() })
  after(() => app.close())
  beforeEach(() => resetShop(app))

  describe('POST /checkout', () => {
    it('201: a gold customer with a coupon', async () => {
      const cartId = await openCart(app, { customerId: 'c1', region: 'domestic', items: [['P100', 2], ['P300', 1]], couponCode: 'SAVE10' })

      const response = await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      assert.equal(response.status, 201)
      assert.deepEqual(await response.json(), { id: 'O1000', subtotal: 5897, discount: 1121, shipping: 499, tax: 1098, total: 6373, points: 126 })
      const customer = await fetch(app.url + '/customers/c1')
      assert.deepEqual(await customer.json(), { id: 'c1', name: 'Alice', tier: 'gold', points: 126 })
    })

    it('400: invalid JSON', async () => {
      const response = await fetch(app.url + '/checkout', { method: 'POST', body: '{' })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it('400: an empty cart', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'eu' })

      const response = await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'cart empty' })
    })

    it('404: an unknown cart', async () => {
      const response = await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId: 'zzz' }) })

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'no cart' })
    })

    it('409: a cart checked out twice', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'eu', items: [['P300', 1]] })
      await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      const response = await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      assert.equal(response.status, 409)
      assert.deepEqual(await response.json(), { error: 'already checked out' })
    })

    it('409: the stock sold to another cart meanwhile', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P500', 1]] })
      await placeOrder(app, { customerId: 'c2', region: 'domestic', items: [['P500', 15]] })

      const response = await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      assert.equal(response.status, 409)
      assert.deepEqual(await response.json(), { error: 'not enough stock for P500' })
    })
  })

  describe('POST /orders/:id/cancel', () => {
    it('200: a paid order', async () => {
      const order = await placeOrder(app, { customerId: 'c1', region: 'domestic', items: [['P700', 1]] })

      const response = await fetch(app.url + '/orders/' + order.id + '/cancel', { method: 'POST' })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { id: order.id, status: 'cancelled' })
      const customer = await fetch(app.url + '/customers/c1')
      assert.deepEqual(await customer.json(), { id: 'c1', name: 'Alice', tier: 'gold', points: 0 })
    })

    it('404: an unknown order', async () => {
      const response = await fetch(app.url + '/orders/nope/cancel', { method: 'POST' })

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'not found' })
    })

    it('409: an order cancelled twice', async () => {
      const order = await placeOrder(app, { customerId: 'c1', region: 'domestic', items: [['P700', 1]] })
      await fetch(app.url + '/orders/' + order.id + '/cancel', { method: 'POST' })

      const response = await fetch(app.url + '/orders/' + order.id + '/cancel', { method: 'POST' })

      assert.equal(response.status, 409)
      assert.deepEqual(await response.json(), { error: 'already cancelled' })
    })
  })

  describe('GET /orders/:id/invoice', () => {
    it('200: a silver customer with a category coupon', async () => {
      const order = await placeOrder(app, { customerId: 'c2', region: 'eu', items: [['P400', 3], ['P600', 4]], couponCode: 'GROCERY20' })

      const response = await fetch(app.url + '/orders/' + order.id + '/invoice')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        orderId: order.id,
        lines: [
          { sku: 'P400', name: 'Tea sampler', qty: 3, unitPrice: 1599, lineTotal: 4797 },
          { sku: 'P600', name: 'Filter papers', qty: 4, unitPrice: 399, lineTotal: 1596 },
        ],
        subtotal: 6393,
        discount: 1231,
        shipping: 999,
        tax: 1032,
        total: 7193,
      })
    })

    it('200: as text', async () => {
      const order = await placeOrder(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })

      const response = await fetch(app.url + '/orders/' + order.id + '/invoice?format=text')

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'text/plain')
      assert.equal(await response.text(), [
        'INVOICE O1000',
        'Customer: Carol',
        '',
        '1 x Mug @ 8.99 = 8.99',
        '',
        'Subtotal: 8.99',
        'Discount: -0.00',
        'Shipping: 4.99',
        'Tax: 2.07',
        'TOTAL: 16.05',
        '',
      ].join('\n'))
    })

    it('404: an unknown order', async () => {
      const response = await fetch(app.url + '/orders/O1/invoice')

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'not found' })
    })
  })

  describe('GET /orders.csv', () => {
    it('200: one order', async () => {
      await placeOrder(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })

      const response = await fetch(app.url + '/orders.csv')

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'text/plain')
      assert.equal(await response.text(), [
        'id,customer,region,status,subtotal,discount,shipping,tax,total',
        'O1000,c3,domestic,paid,8.99,0.00,4.99,2.07,16.05',
        '',
      ].join('\n'))
    })
  })
})
