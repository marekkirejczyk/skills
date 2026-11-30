const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { tierName, customerView } = require('../../src/customers')
const { freshShop } = require('../support/shop')

describe('customers', () => {
  beforeEach(() => freshShop())

  describe('tierName', () => {
    it('level 2', () => {
      assert.equal(tierName(2), 'gold')
    })

    it('level 1', () => {
      assert.equal(tierName(1), 'silver')
    })

    it('level 0', () => {
      assert.equal(tierName(0), 'basic')
    })

    it('an unknown level', () => {
      assert.equal(tierName(3), 'basic')
    })
  })

  describe('customerView', () => {
    it('a gold customer', () => {
      assert.deepEqual(customerView('c1'), { id: 'c1', name: 'Alice', tier: 'gold', points: 0 })
    })

    it('an unknown customer', () => {
      assert.equal(customerView('nobody'), null)
    })
  })
})
