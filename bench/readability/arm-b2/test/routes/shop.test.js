const { describe, it, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { startApp, resetShop, openCart, placeOrder } = require('../support/app')

describe('shop routes', () => {
  let app
  before(async () => { app = await startApp() })
  after(() => app.close())
  beforeEach(() => resetShop(app))

  describe('GET /customers/:id', () => {
    it('200: a silver customer', async () => {
      const response = await fetch(app.url + '/customers/c2')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { id: 'c2', name: 'Bob', tier: 'silver', points: 0 })
    })

    it('404: an unknown customer', async () => {
      const response = await fetch(app.url + '/customers/nobody')

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'not found' })
    })
  })

  describe('GET /reports/sales', () => {
    it('200: two paid orders and a cancelled one', async () => {
      await placeOrder(app, { customerId: 'c1', region: 'domestic', items: [['P100', 2], ['P300', 1]], couponCode: 'SAVE10' })
      await placeOrder(app, { customerId: 'c2', region: 'world', items: [['P200', 1]], couponCode: 'BIGSPENDER' })
      const cancelled = await placeOrder(app, { customerId: 'c3', region: 'eu', items: [['P300', 2]] })
      await fetch(app.url + '/orders/' + cancelled.id + '/cancel', { method: 'POST' })

      const response = await fetch(app.url + '/reports/sales')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {
        orders: 2,
        gross: 40797,
        discounts: 2866,
        shipping: 499,
        tax: 1098,
        revenue: 39528,
        bySku: { P100: { qty: 2, gross: 4998 }, P300: { qty: 1, gross: 899 }, P200: { qty: 1, gross: 34900 } },
      })
    })
  })

  describe('GET /reports/top', () => {
    it('200: the top product by gross', async () => {
      await placeOrder(app, { customerId: 'c1', region: 'domestic', items: [['P100', 2], ['P200', 1]] })

      const response = await fetch(app.url + '/reports/top?limit=1')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), [{ sku: 'P200', qty: 1, gross: 34900 }])
    })
  })

  describe('POST /admin/reset', () => {
    it('200: carts from before are gone', async () => {
      const cartId = await openCart(app, { customerId: 'c3', region: 'domestic' })

      const response = await fetch(app.url + '/admin/reset', { method: 'POST' })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { ok: true })
      const read = await fetch(app.url + '/carts/' + cartId)
      assert.equal(read.status, 404)
    })
  })

  describe('an unknown route', () => {
    it('404: PUT /carts', async () => {
      const response = await fetch(app.url + '/carts', { method: 'PUT' })

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'not found' })
    })
  })
})
