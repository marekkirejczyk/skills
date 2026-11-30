const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const db = require('../../src/db')
const { freshShop, orderRow } = require('../support/shop')

describe('db', () => {
  beforeEach(() => freshShop())

  describe('findProduct', () => {
    it('a known sku', () => {
      assert.deepEqual(db.findProduct('P300'), { sku: 'P300', name: 'Mug', price: 899, cat: 'kitchen', w: 0.4, stock: 200 })
    })

    it('an unknown sku', () => {
      assert.equal(db.findProduct('NOPE'), null)
    })
  })

  describe('findCustomer', () => {
    it('a known customer', () => {
      assert.deepEqual(db.findCustomer('c1'), { id: 'c1', name: 'Alice', lvl: 2, pts: 0 })
    })

    it('an unknown customer', () => {
      assert.equal(db.findCustomer('nobody'), undefined)
    })
  })

  describe('findCoupon', () => {
    it('a known code', () => {
      assert.deepEqual(db.findCoupon('FIVER'), { t: 'f', v: 500, min: 2000 })
    })

    it('a known code in lower case', () => {
      assert.deepEqual(db.findCoupon('fiver'), { t: 'f', v: 500, min: 2000 })
    })

    it('an unknown code', () => {
      assert.equal(db.findCoupon('NOPE'), null)
    })

    it('no code', () => {
      assert.equal(db.findCoupon(null), null)
    })
  })

  describe('findOrder', () => {
    it('a stored order', () => {
      const order = orderRow({ id: 'O1000' })
      db.DB.orders.push(order)

      assert.equal(db.findOrder('O1000'), order)
    })

    it('an unknown order', () => {
      assert.equal(db.findOrder('O1'), null)
    })
  })

  describe('nextCartId', () => {
    it('two ids in a row', () => {
      assert.deepEqual([db.nextCartId(), db.nextCartId()], ['k1', 'k2'])
    })
  })

  describe('nextOrderId', () => {
    it('two ids in a row', () => {
      assert.deepEqual([db.nextOrderId(), db.nextOrderId()], ['O1000', 'O1001'])
    })
  })

  describe('resetToSeedData', () => {
    it('after carts, orders and stock changes', () => {
      db.DB.carts.k1 = { id: 'k1' }
      db.DB.orders.push(orderRow())
      db.findProduct('P300').stock = 0
      db.nextCartId()
      db.nextOrderId()

      db.resetToSeedData()

      assert.deepEqual(
        { carts: db.DB.carts, orders: db.DB.orders, mugStock: db.findProduct('P300').stock, nextCartNumber: db.DB.nextCartNumber, nextOrderNumber: db.DB.nextOrderNumber },
        { carts: {}, orders: [], mugStock: 200, nextCartNumber: 1, nextOrderNumber: 1000 },
      )
    })
  })
})
