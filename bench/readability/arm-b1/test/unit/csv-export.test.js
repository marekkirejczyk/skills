const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { formatCents, csvEscape, ordersCsv } = require('../../src/csv-export')
const { freshShop, addOrder } = require('../support/shop')

describe('csv-export', () => {
  beforeEach(() => freshShop())

  describe('formatCents', () => {
    it('euros and cents', () => {
      assert.equal(formatCents(1234), '12.34')
    })

    it('cents below ten', () => {
      assert.equal(formatCents(5), '0.05')
    })

    it('zero', () => {
      assert.equal(formatCents(0), '0.00')
    })

    it('a negative amount', () => {
      assert.equal(formatCents(-1234), '-12.34')
    })
  })

  describe('csvEscape', () => {
    it('plain text', () => {
      assert.equal(csvEscape('paid'), 'paid')
    })

    it('a comma', () => {
      assert.equal(csvEscape('a,b'), '"a,b"')
    })

    it('a double quote', () => {
      assert.equal(csvEscape('say "hi"'), '"say ""hi"""')
    })

    it('a number', () => {
      assert.equal(csvEscape(12), '12')
    })

    it('an empty string', () => {
      assert.equal(csvEscape(''), '')
    })
  })

  describe('ordersCsv', () => {
    it('no orders', () => {
      assert.equal(ordersCsv(), 'id,customer,region,status,subtotal,discount,shipping,tax,total\n')
    })

    it('a paid and a cancelled order', () => {
      addOrder({ id: 'O1000', subtotal: 899, discount: 0, shipping: 499, tax: 207, total: 1605 })
      addOrder({ id: 'O1001', customerId: 'c1', region: 'eu', status: 'cancelled', subtotal: 5897, discount: 1121, shipping: 999, tax: 955, total: 6730 })

      assert.equal(ordersCsv(), [
        'id,customer,region,status,subtotal,discount,shipping,tax,total',
        'O1000,c3,domestic,paid,8.99,0.00,4.99,2.07,16.05',
        'O1001,c1,eu,cancelled,58.97,11.21,9.99,9.55,67.30',
        '',
      ].join('\n'))
    })

    it('a customer id with a comma', () => {
      addOrder({ customerId: 'c,1', subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 })

      assert.equal(ordersCsv().split('\n')[1], 'O1000,"c,1",domestic,paid,0.00,0.00,0.00,0.00,0.00')
    })
  })
})
