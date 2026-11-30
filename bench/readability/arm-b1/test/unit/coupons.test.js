const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { couponError, couponDiscount } = require('../../src/coupons')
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

  describe('couponDiscount', () => {
    it('a percent coupon', () => {
      assert.equal(couponDiscount('SAVE10', [COFFEE, MUG, MUG]), 430)
    })

    it('a percent coupon one cent below its minimum spend', () => {
      addCoupon('MIN1000', { t: 'p', v: 10, min: 1000 })
      assert.equal(couponDiscount('MIN1000', [{ price: 999, qty: 1, category: 'kitchen' }]), 0)
    })

    it('a percent coupon exactly at its minimum spend', () => {
      addCoupon('MIN1000', { t: 'p', v: 10, min: 1000 })
      assert.equal(couponDiscount('MIN1000', [{ price: 1000, qty: 1, category: 'kitchen' }]), 100)
    })

    it('a category coupon on a mixed basket', () => {
      assert.equal(couponDiscount('GROCERY20', [COFFEE, MUG]), 500)
    })

    it('a category coupon with nothing from its category', () => {
      assert.equal(couponDiscount('GROCERY20', [MUG]), 0)
    })

    it('a fixed coupon', () => {
      assert.equal(couponDiscount('FIVER', [COFFEE]), 500)
    })

    it('a fixed coupon worth more than the basket', () => {
      addCoupon('TENOFF', { t: 'f', v: 1000, min: 0 })
      assert.equal(couponDiscount('TENOFF', [{ price: 399, qty: 1, category: 'kitchen' }]), 399)
    })

    it('a code in lower case', () => {
      assert.equal(couponDiscount('fiver', [COFFEE]), 500)
    })

    it('an unknown code', () => {
      assert.equal(couponDiscount('NOPE', [COFFEE]), 0)
    })
  })
})
