const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { lineTotal, taxFor, taxPercentFor, shippingCost, couponDiscount, tierDiscount, priceItems } = require('../../src/pricing')

const COFFEE = { price: 2499, qty: 1, category: 'grocery', weight: 1 }
const MUG = { price: 899, qty: 1, category: 'kitchen', weight: 0.4 }
const LIGHT_ITEM = { qty: 1, weight: 0.4 }
const SAVE10 = { t: 'p', v: 10, min: 3000 }
const FIVER = { t: 'f', v: 500, min: 2000 }
const GROCERY20 = { t: 'p', v: 20, min: 0, cat: 'grocery' }

function item(overrides) {
  return Object.assign({}, MUG, overrides)
}

describe('pricing', () => {
  describe('lineTotal', () => {
    it('two mugs', () => {
      assert.equal(lineTotal({ price: 899, qty: 2 }), 1798)
    })
  })

  describe('taxFor', () => {
    it('domestic', () => {
      assert.equal(taxFor(1000, 'domestic'), 230)
    })

    it('eu', () => {
      assert.equal(taxFor(1000, 'eu'), 200)
    })

    it('world', () => {
      assert.equal(taxFor(1000, 'world'), 0)
    })

    it('an unknown region', () => {
      assert.equal(taxFor(1000, 'mars'), 0)
    })

    it('a fraction of a cent above a half', () => {
      assert.equal(taxFor(1798, 'domestic'), 414)
    })

    it('exactly half a cent', () => {
      assert.equal(taxFor(50, 'domestic'), 12)
    })

    it('zero', () => {
      assert.equal(taxFor(0, 'domestic'), 0)
    })
  })

  describe('taxPercentFor', () => {
    it('domestic', () => {
      assert.equal(taxPercentFor('domestic'), 23)
    })

    it('world', () => {
      assert.equal(taxPercentFor('world'), 0)
    })

    it('an unknown region', () => {
      assert.equal(taxPercentFor('mars'), 0)
    })
  })

  describe('shippingCost', () => {
    it('no items', () => {
      assert.equal(shippingCost([], 'domestic', 0), 0)
    })

    it('domestic', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'domestic', 899), 499)
    })

    it('eu', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'eu', 899), 999)
    })

    it('world', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'world', 899), 1999)
    })

    it('an unknown region', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'mars', 899), 1999)
    })

    it('one cent below free shipping', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'domestic', 9999), 499)
    })

    it('exactly at free shipping', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'domestic', 10000), 0)
    })

    it('one cent above free shipping', () => {
      assert.equal(shippingCost([LIGHT_ITEM], 'domestic', 10001), 0)
    })

    it('an item of exactly 5 kg', () => {
      assert.equal(shippingCost([{ qty: 1, weight: 5 }], 'domestic', 899), 499)
    })

    it('an item just over 5 kg', () => {
      assert.equal(shippingCost([{ qty: 1, weight: 5.1 }], 'domestic', 899), 699)
    })

    it('three heavy items on one line', () => {
      assert.equal(shippingCost([{ qty: 3, weight: 6 }], 'domestic', 899), 1099)
    })

    it('two heavy lines and a light one', () => {
      assert.equal(shippingCost([{ qty: 1, weight: 6 }, LIGHT_ITEM, { qty: 2, weight: 9 }], 'eu', 899), 1599)
    })
  })

  describe('couponDiscount', () => {
    it('no coupon', () => {
      assert.equal(couponDiscount(null, [COFFEE]), 0)
    })

    it('a percent coupon', () => {
      assert.equal(couponDiscount(SAVE10, [COFFEE, MUG, MUG]), 430)
    })

    it('a percent coupon one cent below its minimum spend', () => {
      assert.equal(couponDiscount({ t: 'p', v: 10, min: 1000 }, [item({ price: 999 })]), 0)
    })

    it('a percent coupon exactly at its minimum spend', () => {
      assert.equal(couponDiscount({ t: 'p', v: 10, min: 1000 }, [item({ price: 1000 })]), 100)
    })

    it('a category coupon on a mixed basket', () => {
      assert.equal(couponDiscount(GROCERY20, [COFFEE, MUG]), 500)
    })

    it('a category coupon with nothing from its category', () => {
      assert.equal(couponDiscount(GROCERY20, [MUG]), 0)
    })

    it('a fixed coupon', () => {
      assert.equal(couponDiscount(FIVER, [COFFEE]), 500)
    })

    it('a fixed coupon worth more than the basket', () => {
      assert.equal(couponDiscount({ t: 'f', v: 1000, min: 0 }, [item({ price: 399 })]), 399)
    })

    it('a fixed coupon ignores its category', () => {
      assert.equal(couponDiscount({ t: 'f', v: 500, min: 0, cat: 'grocery' }, [MUG]), 500)
    })
  })

  describe('tierDiscount', () => {
    it('gold', () => {
      assert.equal(tierDiscount(5307, 2), 531)
    })

    it('silver', () => {
      assert.equal(tierDiscount(899, 1), 45)
    })

    it('basic', () => {
      assert.equal(tierDiscount(899, 0), 0)
    })

    it('no tier, for a customer who no longer exists', () => {
      assert.equal(tierDiscount(899, undefined), 0)
    })

    it('silver on exactly half a cent', () => {
      assert.equal(tierDiscount(10, 1), 1)
    })

    it('gold on exactly half a cent', () => {
      assert.equal(tierDiscount(5, 2), 1)
    })
  })

  describe('priceItems', () => {
    it('no items', () => {
      assert.deepEqual(priceItems({ items: [], coupon: null, tierLevel: 0, region: 'domestic' }), { subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 })
    })

    it('a basic customer with two mugs', () => {
      assert.deepEqual(priceItems({ items: [item({ qty: 2 })], coupon: null, tierLevel: 0, region: 'domestic' }), { subtotal: 1798, discount: 0, shipping: 499, tax: 414, total: 2711 })
    })

    it('a gold customer with a percent coupon', () => {
      assert.deepEqual(priceItems({ items: [Object.assign({}, COFFEE, { qty: 2 }), MUG], coupon: SAVE10, tierLevel: 2, region: 'domestic' }), { subtotal: 5897, discount: 1121, shipping: 499, tax: 1098, total: 6373 })
    })

    it('a silver customer to the world, over free shipping', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 34900, weight: 9 })], coupon: null, tierLevel: 1, region: 'world' }), { subtotal: 34900, discount: 1745, shipping: 0, tax: 0, total: 33155 })
    })

    it('a silver customer to the eu', () => {
      assert.deepEqual(priceItems({ items: [MUG], coupon: null, tierLevel: 1, region: 'eu' }), { subtotal: 899, discount: 45, shipping: 999, tax: 171, total: 2024 })
    })

    it('a fixed coupon', () => {
      assert.deepEqual(priceItems({ items: [COFFEE], coupon: FIVER, tierLevel: 0, region: 'domestic' }), { subtotal: 2499, discount: 500, shipping: 499, tax: 460, total: 2958 })
    })

    it('a category coupon', () => {
      assert.deepEqual(priceItems({ items: [COFFEE, MUG], coupon: GROCERY20, tierLevel: 0, region: 'domestic' }), { subtotal: 3398, discount: 500, shipping: 499, tax: 667, total: 4064 })
    })

    it('a gold discount that brings the total under free shipping', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 5900, weight: 2 }), Object.assign({}, COFFEE, { qty: 2 })], coupon: null, tierLevel: 2, region: 'domestic' }), { subtotal: 10898, discount: 1090, shipping: 499, tax: 2256, total: 12563 })
    })

    it('one cent below free shipping', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 9999 })], coupon: null, tierLevel: 0, region: 'world' }), { subtotal: 9999, discount: 0, shipping: 1999, tax: 0, total: 11998 })
    })

    it('exactly at free shipping', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 10000 })], coupon: null, tierLevel: 0, region: 'world' }), { subtotal: 10000, discount: 0, shipping: 0, tax: 0, total: 10000 })
    })

    it('two items of exactly 5 kg', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 1000, qty: 2, weight: 5 })], coupon: null, tierLevel: 0, region: 'world' }), { subtotal: 2000, discount: 0, shipping: 1999, tax: 0, total: 3999 })
    })

    it('two items just over 5 kg', () => {
      assert.deepEqual(priceItems({ items: [item({ price: 1000, qty: 2, weight: 5.1 })], coupon: null, tierLevel: 0, region: 'world' }), { subtotal: 2000, discount: 0, shipping: 2399, tax: 0, total: 4399 })
    })

    it('an unknown region ships as world with no tax', () => {
      assert.deepEqual(priceItems({ items: [MUG], coupon: null, tierLevel: 0, region: 'mars' }), { subtotal: 899, discount: 0, shipping: 1999, tax: 0, total: 2898 })
    })
  })
})
