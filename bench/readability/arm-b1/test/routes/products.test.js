const { describe, it, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { startApp, resetShop, placeOrder } = require('../support/app')

describe('products routes', () => {
  let app
  before(async () => { app = await startApp() })
  after(() => app.close())
  beforeEach(() => resetShop(app))

  describe('GET /products', () => {
    it('200: appliances sorted by price', async () => {
      const response = await fetch(app.url + '/products?cat=appliances&sort=price')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), [
        { sku: 'P700', name: 'Kettle', price: 5900, category: 'appliances', weight: 2, inStock: true },
        { sku: 'P500', name: 'Grinder', price: 12900, category: 'appliances', weight: 6, inStock: true },
        { sku: 'P200', name: 'Espresso machine', price: 34900, category: 'appliances', weight: 9, inStock: true },
      ])
    })
  })

  describe('GET /products, with a search given twice', () => {
    it('500: the handler throws', async (t) => {
      const log = t.mock.method(console, 'log', () => {})

      const response = await fetch(app.url + '/products?q=tea&q=mug')

      assert.equal(response.status, 500)
      assert.deepEqual(await response.json(), { error: 'internal' })
      assert.deepEqual(log.mock.calls.map((call) => [call.arguments[0], call.arguments[1].constructor]), [['ERR', TypeError]])
    })
  })

  describe('GET /products/:sku', () => {
    it('200: a known product', async () => {
      const response = await fetch(app.url + '/products/P300')

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { sku: 'P300', name: 'Mug', price: 899, category: 'kitchen', weight: 0.4, inStock: true })
    })

    it('404: an unknown product', async () => {
      const response = await fetch(app.url + '/products/NOPE')

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'not found' })
    })
  })

  describe('POST /admin/restock', () => {
    it('200: a sold-out product restocked', async () => {
      await placeOrder(app, { customerId: 'c3', region: 'domestic', items: [['P500', 15]] })

      const response = await fetch(app.url + '/admin/restock', { method: 'POST', body: JSON.stringify({ sku: 'P500', qty: 5 }) })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { sku: 'P500', name: 'Grinder', price: 12900, category: 'appliances', weight: 6, inStock: true })
    })

    it('400: invalid JSON', async () => {
      const response = await fetch(app.url + '/admin/restock', { method: 'POST', body: '{' })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad json' })
    })

    it('400: a quantity of zero', async () => {
      const response = await fetch(app.url + '/admin/restock', { method: 'POST', body: JSON.stringify({ sku: 'P100', qty: 0 }) })

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'bad qty' })
    })

    it('404: an unknown product', async () => {
      const response = await fetch(app.url + '/admin/restock', { method: 'POST', body: JSON.stringify({ sku: 'NOPE', qty: 5 }) })

      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: 'no such product' })
    })
  })
})
