const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { buildInvoice, invoiceText } = require('../../src/invoice')
const { freshShop, addCoupon, orderRow } = require('../support/shop')

const COFFEE = { sku: 'P100', name: 'Coffee beans 1kg', price: 2499, qty: 1, category: 'grocery', weight: 1 }
const MUG = { sku: 'P300', name: 'Mug', price: 899, qty: 1, category: 'kitchen', weight: 0.4 }

function pricesOf(invoice) {
  return { subtotal: invoice.subtotal, discount: invoice.discount, shipping: invoice.shipping, tax: invoice.tax, total: invoice.total }
}

describe('invoice', () => {
  beforeEach(() => freshShop())

  describe('buildInvoice', () => {
    it('a silver customer with a category coupon', () => {
      const order = orderRow({
        customerId: 'c2',
        region: 'eu',
        tierLevel: 1,
        couponCode: 'GROCERY20',
        items: [
          { sku: 'P400', name: 'Tea sampler', price: 1599, qty: 3, category: 'grocery', weight: 0.5 },
          { sku: 'P600', name: 'Filter papers', price: 399, qty: 4, category: 'kitchen', weight: 0.1 },
        ],
      })

      assert.deepEqual(buildInvoice(order), {
        orderId: 'O1000',
        customer: 'Bob',
        lines: [
          { sku: 'P400', name: 'Tea sampler', qty: 3, unitPrice: 1599, lineTotal: 4797 },
          { sku: 'P600', name: 'Filter papers', qty: 4, unitPrice: 399, lineTotal: 1596 },
        ],
        subtotal: 6393,
        discount: 1231,
        shipping: 999,
        tax: 1032,
        total: 7193,
      })
    })

    it('a customer who no longer exists', () => {
      assert.equal(buildInvoice(orderRow({ customerId: 'ghost', items: [MUG] })).customer, '?')
    })

    it('the tier stored on the order, not the customer\'s current tier', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ customerId: 'c3', tierLevel: 2, region: 'world', items: [MUG] }))), { subtotal: 899, discount: 90, shipping: 1999, tax: 0, total: 2808 })
    })

    it('a gold customer with a percent coupon', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ customerId: 'c1', tierLevel: 2, couponCode: 'SAVE10', items: [Object.assign({}, COFFEE, { qty: 2 }), MUG] }))), { subtotal: 5897, discount: 1121, shipping: 499, tax: 1098, total: 6373 })
    })

    it('a fixed coupon', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ couponCode: 'FIVER', items: [COFFEE] }))), { subtotal: 2499, discount: 500, shipping: 499, tax: 460, total: 2958 })
    })

    it('a fixed coupon worth more than the subtotal', () => {
      addCoupon('TENOFF', { t: 'f', v: 1000, min: 0 })

      assert.deepEqual(pricesOf(buildInvoice(orderRow({ couponCode: 'TENOFF', region: 'world', items: [Object.assign({}, MUG, { price: 399 })] }))), { subtotal: 399, discount: 399, shipping: 1999, tax: 0, total: 1999 })
    })

    it('a coupon below its minimum spend', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ couponCode: 'SAVE10', region: 'world', items: [MUG] }))), { subtotal: 899, discount: 0, shipping: 1999, tax: 0, total: 2898 })
    })

    it('one cent below free shipping', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ region: 'world', items: [Object.assign({}, MUG, { price: 9999 })] }))), { subtotal: 9999, discount: 0, shipping: 1999, tax: 0, total: 11998 })
    })

    it('exactly at free shipping', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ region: 'world', items: [Object.assign({}, MUG, { price: 10000 })] }))), { subtotal: 10000, discount: 0, shipping: 0, tax: 0, total: 10000 })
    })

    it('an item of exactly 5 kg', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ region: 'world', items: [Object.assign({}, MUG, { price: 1000, qty: 2, weight: 5 })] }))), { subtotal: 2000, discount: 0, shipping: 1999, tax: 0, total: 3999 })
    })

    it('two items just over 5 kg', () => {
      assert.deepEqual(pricesOf(buildInvoice(orderRow({ region: 'world', items: [Object.assign({}, MUG, { price: 1000, qty: 2, weight: 5.1 })] }))), { subtotal: 2000, discount: 0, shipping: 2399, tax: 0, total: 4399 })
    })
  })

  describe('invoiceText', () => {
    it('an invoice with two lines and a discount', () => {
      const invoice = {
        orderId: 'O1000',
        customer: 'Bob',
        lines: [
          { sku: 'P400', name: 'Tea sampler', qty: 3, unitPrice: 1599, lineTotal: 4797 },
          { sku: 'P600', name: 'Filter papers', qty: 4, unitPrice: 399, lineTotal: 1596 },
        ],
        subtotal: 6393,
        discount: 1231,
        shipping: 999,
        tax: 1032,
        total: 7193,
      }

      assert.equal(invoiceText(invoice), [
        'INVOICE O1000',
        'Customer: Bob',
        '',
        '3 x Tea sampler @ 15.99 = 47.97',
        '4 x Filter papers @ 3.99 = 15.96',
        '',
        'Subtotal: 63.93',
        'Discount: -12.31',
        'Shipping: 9.99',
        'Tax: 10.32',
        'TOTAL: 71.93',
        '',
      ].join('\n'))
    })
  })
})
