const { describe, it, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { startApp, resetShop, openCart, placeOrder } = require('../support/app')

describe('carts routes', () => {
  let app
  before(async () => { app = await startApp() })
  after(() => app.close())
  beforeEach(() => resetShop(app))

  describe('POST /carts', () => {
    it('201: a cart for a known customer', async () => {
      const response = await fetch(app.url + '/carts', { method: 'POST', body: JSON.stringify({ customerId: 'c3', region: 'domestic' }) })

      assert.equal(response.status, 201)
      assert.deepEqual(await response.json(), { id: 'k1' })
      const read = await fetch(app.url + '/carts/k1')
      assert.deepEqual(await read.json(), { id: 'k1', items: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0, coupon: null })
    })

    it('400: invalid JSON', async () => {
      const response = await fetch(app.url + '/carts', { method: 'POST', body: '{' })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it('400: an unknown customer', async () => {
      const response = await fetch(app.url + '/carts', { method: 'POST', body: JSON.stringify({ customerId: 'nobody', region: 'domestic' }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'unknown customer' })
    })

    it('400: an unknown region', async () => {
      const response = await fetch(app.url + '/carts', { method: 'POST', body: JSON.stringify({ customerId: 'c1', region: 'mars' }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad region' })
    })
  })

  describe('GET /carts/:id', () => {
    it('200: a cart with two mugs', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 2]] })

      const response = await fetch(app.url + '/carts/' + cartId)

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        id: cartId,
        items: [{ sku: 'P300', name: 'Mug', qty: 2, price: 899, total: 1798 }],
        subtotal: 1798,
        discount: 0,
        shipping: 499,
        tax: 414,
        total: 2711,
        coupon: null,
      })
    })

    it('404: an unknown cart', async () => {
      const response = await fetch(app.url + '/carts/nope')

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'no cart' })
    })
  })

  describe('POST /carts/:id/items', () => {
    it('200: a gold customer adds a mug to coffee beans', async () => {
      const cartId = await openCart(app, { customerId: 'c1', region: 'eu', items: [['P100', 2]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: JSON.stringify({ sku: 'P300', qty: 1 }) })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        id: cartId,
        items: [
          { sku: 'P100', name: 'Coffee beans 1kg', qty: 2, price: 2499, total: 4998 },
          { sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 },
        ],
        subtotal: 5897,
        discount: 590,
        shipping: 999,
        tax: 1061,
        total: 7367,
        coupon: null,
      })
    })

    it('400: invalid JSON', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: '{' })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it('400: a quantity of zero', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: JSON.stringify({ sku: 'P500', qty: 0 }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad qty' })
    })

    it('404: an unknown product', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: JSON.stringify({ sku: 'P999', qty: 1 }) })

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'no such product' })
    })

    it('409: more than the stock', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: JSON.stringify({ sku: 'P500', qty: 16 }) })

      assert.equal(response.status, 409)
      assert.deepEqual(await response.json(), { error: 'not enough stock' })
    })

    it('409: a cart already checked out', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })
      await fetch(app.url + '/checkout', { method: 'POST', body: JSON.stringify({ cartId }) })

      const response = await fetch(app.url + '/carts/' + cartId + '/items', { method: 'POST', body: JSON.stringify({ sku: 'P300', qty: 1 }) })

      assert.equal(response.status, 409)
      assert.deepEqual(await response.json(), { error: 'cart closed' })
    })
  })

  describe('DELETE /carts/:id/items/:sku', () => {
    it('200: the grinder removed from a grinder and a mug', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P500', 1], ['P300', 1]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/items/P500', { method: 'DELETE' })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        id: cartId,
        items: [{ sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 }],
        subtotal: 899,
        discount: 0,
        shipping: 499,
        tax: 207,
        total: 1605,
        coupon: null,
      })
    })
  })

  describe('POST /carts/:id/coupon', () => {
    it('200: a category coupon typed in lower case', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P100', 1], ['P300', 1]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/coupon', { method: 'POST', body: JSON.stringify({ code: 'grocery20' }) })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        id: cartId,
        items: [
          { sku: 'P100', name: 'Coffee beans 1kg', qty: 1, price: 2499, total: 2499 },
          { sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 },
        ],
        subtotal: 3398,
        discount: 500,
        shipping: 499,
        tax: 667,
        total: 4064,
        coupon: 'GROCERY20',
      })
    })

    it('400: invalid JSON', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/carts/' + cartId + '/coupon', { method: 'POST', body: '{' })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it('400: an unknown coupon', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/coupon', { method: 'POST', body: JSON.stringify({ code: 'NOPE' }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad coupon' })
    })

    it('400: a code that is not text (today: reported as bad json)', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/coupon', { method: 'POST', body: JSON.stringify({ code: 5 }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it.skip('400: a code that is not text (bug: an error thrown while handling a body is reported as bad json)', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1]] })

      const response = await fetch(app.url + '/carts/' + cartId + '/coupon', { method: 'POST', body: JSON.stringify({ code: 5 }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad coupon' })
    })
  })

  describe('GET /shipping-quote', () => {
    it('200: a mug and filter papers, below free shipping', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P300', 1], ['P600', 2]] })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { shipping: 499, freeFrom: 10000, missing: 8303 })
    })

    it('200: a kettle to the world', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'world', items: [['P700', 1]] })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.deepEqual(await response.json(), { shipping: 1999, freeFrom: 10000, missing: 4100 })
    })

    it('200: a kettle to the eu', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'eu', items: [['P700', 1]] })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.deepEqual(await response.json(), { shipping: 999, freeFrom: 10000, missing: 4100 })
    })

    it('200: a grinder, over free shipping', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic', items: [['P500', 1]] })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.deepEqual(await response.json(), { shipping: 0, freeFrom: 10000, missing: 0 })
    })

    it('200: an empty cart', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.deepEqual(await response.json(), { shipping: 0, freeFrom: 10000, missing: 10000 })
    })

    it('200: a gold discount counts towards free shipping', async () => {
      const cartId = await openCart(app, { customerId: 'c1', region: 'domestic', items: [['P700', 1], ['P100', 2]] })

      const response = await fetch(app.url + '/shipping-quote?cartId=' + cartId)

      assert.deepEqual(await response.json(), { shipping: 499, freeFrom: 10000, missing: 10000 - 9808 })
    })

    it('404: an unknown cart', async () => {
      const response = await fetch(app.url + '/shipping-quote?cartId=nope')

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'no cart' })
    })
  })
})
