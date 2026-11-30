const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const db = require('../../src/db')
const inventory = require('../../src/inventory')
const { freshShop } = require('../support/shop')

describe('inventory', () => {
  beforeEach(() => freshShop())

  describe('stockError', () => {
    it('less than the stock', () => {
      assert.equal(inventory.stockError([{ sku: 'P500', qty: 14 }]), null)
    })

    it('exactly the stock', () => {
      assert.equal(inventory.stockError([{ sku: 'P500', qty: 15 }]), null)
    })

    it('one more than the stock', () => {
      assert.equal(inventory.stockError([{ sku: 'P500', qty: 16 }]), 'not enough stock for P500')
    })

    it('two lines short, the first named', () => {
      assert.equal(inventory.stockError([{ sku: 'P300', qty: 1 }, { sku: 'P500', qty: 16 }, { sku: 'P200', qty: 21 }]), 'not enough stock for P500')
    })
  })

  describe('takeStock', () => {
    it('two lines', () => {
      inventory.takeStock([{ sku: 'P500', qty: 2 }, { sku: 'P300', qty: 5 }])

      assert.deepEqual([db.findProduct('P500').stock, db.findProduct('P300').stock], [13, 195])
    })
  })

  describe('returnStock', () => {
    it('two lines', () => {
      inventory.returnStock([{ sku: 'P500', qty: 2 }, { sku: 'P300', qty: 5 }])

      assert.deepEqual([db.findProduct('P500').stock, db.findProduct('P300').stock], [17, 205])
    })
  })

  describe('restock', () => {
    it('a known product', () => {
      assert.equal(inventory.restock('P500', 5), null)
      assert.equal(db.findProduct('P500').stock, 20)
    })

    it('an unknown product', () => {
      assert.equal(inventory.restock('NOPE', 5), 'no such product')
    })
  })
})
