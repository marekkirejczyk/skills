const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { awardPoints, revokePoints } = require('../../src/loyalty')

describe('loyalty', () => {
  describe('awardPoints', () => {
    it('a basic customer', () => {
      const customer = { lvl: 0, pts: 10 }

      assert.equal(awardPoints(customer, 6373), 63)
      assert.deepEqual(customer, { lvl: 0, pts: 73 })
    })

    it('a silver customer', () => {
      const customer = { lvl: 1, pts: 0 }

      assert.equal(awardPoints(customer, 6373), 63)
      assert.deepEqual(customer, { lvl: 1, pts: 63 })
    })

    it('a gold customer earns double', () => {
      const customer = { lvl: 2, pts: 0 }

      assert.equal(awardPoints(customer, 6373), 126)
      assert.deepEqual(customer, { lvl: 2, pts: 126 })
    })

    it('a total just under one euro', () => {
      const customer = { lvl: 0, pts: 0 }

      assert.equal(awardPoints(customer, 99), 0)
      assert.deepEqual(customer, { lvl: 0, pts: 0 })
    })

    it('a total of exactly one euro', () => {
      const customer = { lvl: 0, pts: 0 }

      assert.equal(awardPoints(customer, 100), 1)
      assert.deepEqual(customer, { lvl: 0, pts: 1 })
    })
  })

  describe('revokePoints', () => {
    it('fewer points than the customer has', () => {
      const customer = { lvl: 0, pts: 10 }

      revokePoints(customer, 4)

      assert.deepEqual(customer, { lvl: 0, pts: 6 })
    })

    it('more points than the customer has', () => {
      const customer = { lvl: 0, pts: 3 }

      revokePoints(customer, 4)

      assert.deepEqual(customer, { lvl: 0, pts: 0 })
    })

    it('no customer', () => {
      assert.equal(revokePoints(undefined, 4), undefined)
    })
  })
})
