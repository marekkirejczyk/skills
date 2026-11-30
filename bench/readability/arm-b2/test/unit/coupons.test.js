const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { couponError } = require('../../src/coupons')
const { freshShop, addCoupon } = require('../support/shop')

const COFFEE = { price: 2499, qty: 1, category: 'grocery' }
const MUG = { price: 899, qty: 1, category: 'kitchen' }

describe('coupons', () => {
  beforeEach(() => freshShop())

  describe('couponError', () => {
    it('a known code over its minimum spend', () => {
      assert.equal(couponError('SAVE10', 3001), null)
    })

    it('exactly the minimum spend', () => {
      assert.equal(couponError('SAVE10', 3000), null)
    })

    it('one cent below the minimum spend', () => {
      assert.equal(couponError('SAVE10', 2999), 'min spend not reached')
    })

    it('a known code in lower case', () => {
      assert.equal(couponError('save10', 3000), null)
    })

    it('an unknown code', () => {
      assert.equal(couponError('NOPE', 3000), 'bad coupon')
    })

    it('no code', () => {
      assert.equal(couponError(undefined, 3000), 'bad coupon')
    })
  })
})
