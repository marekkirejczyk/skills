const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { salesReport, topProducts } = require('../../src/reports')
const { freshShop, addCoupon, addOrder } = require('../support/shop')

const COFFEE = { sku: 'P100', name: 'Coffee beans 1kg', price: 2499, qty: 1, category: 'grocery', weight: 1 }
const MUG = { sku: 'P300', name: 'Mug', price: 899, qty: 1, category: 'kitchen', weight: 0.4 }

function totalsOf(report) {
  return { gross: report.gross, discounts: report.discounts, shipping: report.shipping, tax: report.tax, revenue: report.revenue }
}

function salesOf(order) {
  addOrder(order)
  return totalsOf(salesReport())
}

describe('reports', () => {
  beforeEach(() => freshShop())

  describe('salesReport', () => {
    it('no orders', () => {
      assert.deepEqual(salesReport(), { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, revenue: 0, bySku: {} })
    })

    it('a cancelled order only', () => {
      addOrder({ status: 'cancelled', items: [MUG] })

      assert.deepEqual(salesReport(), { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, revenue: 0, bySku: {} })
    })

    it('two paid orders sharing a product', () => {
      addOrder({ id: 'O1000', customerId: 'c1', tierLevel: 2, couponCode: 'SAVE10', items: [Object.assign({}, COFFEE, { qty: 2 }), MUG] })
      addOrder({ id: 'O1001', region: 'eu', items: [Object.assign({}, MUG, { qty: 2 })] })

      assert.deepEqual(salesReport(), {
        orders: 2,
        gross: 7695,
        discounts: 1121,
        shipping: 1498,
        tax: 1458,
        revenue: 9530,
        bySku: { P100: { qty: 2, gross: 4998 }, P300: { qty: 3, gross: 2697 } },
      })
    })

    it('a silver customer to the eu', () => {
      assert.deepEqual(salesOf({ tierLevel: 1, region: 'eu', items: [MUG] }), { gross: 899, discounts: 45, shipping: 999, tax: 171, revenue: 2024 })
    })

    it('a fixed coupon', () => {
      assert.deepEqual(salesOf({ couponCode: 'FIVER', items: [COFFEE] }), { gross: 2499, discounts: 500, shipping: 499, tax: 460, revenue: 2958 })
    })

    it('a fixed coupon worth more than the subtotal', () => {
      addCoupon('TENOFF', { t: 'f', v: 1000, min: 0 })

      assert.deepEqual(salesOf({ couponCode: 'TENOFF', region: 'world', items: [Object.assign({}, MUG, { price: 399 })] }), { gross: 399, discounts: 399, shipping: 1999, tax: 0, revenue: 1999 })
    })

    it('a coupon below its minimum spend', () => {
      assert.deepEqual(salesOf({ couponCode: 'SAVE10', region: 'world', items: [MUG] }), { gross: 899, discounts: 0, shipping: 1999, tax: 0, revenue: 2898 })
    })

    it('a category coupon in lower case', () => {
      assert.deepEqual(salesOf({ couponCode: 'grocery20', items: [COFFEE, MUG] }), { gross: 3398, discounts: 500, shipping: 499, tax: 667, revenue: 4064 })
    })

    it('one cent below free shipping', () => {
      assert.deepEqual(salesOf({ region: 'world', items: [Object.assign({}, MUG, { price: 9999 })] }), { gross: 9999, discounts: 0, shipping: 1999, tax: 0, revenue: 11998 })
    })

    it('exactly at free shipping', () => {
      assert.deepEqual(salesOf({ region: 'world', items: [Object.assign({}, MUG, { price: 10000 })] }), { gross: 10000, discounts: 0, shipping: 0, tax: 0, revenue: 10000 })
    })

    it('an item of exactly 5 kg', () => {
      assert.deepEqual(salesOf({ region: 'world', items: [Object.assign({}, MUG, { price: 1000, qty: 2, weight: 5 })] }), { gross: 2000, discounts: 0, shipping: 1999, tax: 0, revenue: 3999 })
    })

    it('two items just over 5 kg', () => {
      assert.deepEqual(salesOf({ region: 'world', items: [Object.assign({}, MUG, { price: 1000, qty: 2, weight: 5.1 })] }), { gross: 2000, discounts: 0, shipping: 2399, tax: 0, revenue: 4399 })
    })
  })

  describe('topProducts', () => {
    function sixProductsSold() {
      addOrder({
        items: ['P100', 'P200', 'P300', 'P400', 'P500', 'P600'].map((sku, index) => ({ sku, name: sku, price: 100 * (index + 1), qty: 1, category: 'x', weight: 1 })),
      })
    }

    it('no limit', () => {
      sixProductsSold()

      assert.deepEqual(topProducts(), [
        { sku: 'P600', qty: 1, gross: 600 },
        { sku: 'P500', qty: 1, gross: 500 },
        { sku: 'P400', qty: 1, gross: 400 },
        { sku: 'P300', qty: 1, gross: 300 },
        { sku: 'P200', qty: 1, gross: 200 },
      ])
    })

    it('a limit of one', () => {
      sixProductsSold()

      assert.deepEqual(topProducts(1), [{ sku: 'P600', qty: 1, gross: 600 }])
    })

    it('no sales', () => {
      assert.deepEqual(topProducts(3), [])
    })
  })
})
