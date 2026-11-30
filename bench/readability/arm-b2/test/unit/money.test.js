const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { formatCents, roundedPercent, sum } = require('../../src/money')

describe('money', () => {
  describe('formatCents', () => {
    it('euros and cents', () => {
      assert.equal(formatCents(1234), '12.34')
    })

    it('cents below ten', () => {
      assert.equal(formatCents(5), '0.05')
    })

    it('whole euros', () => {
      assert.equal(formatCents(100), '1.00')
    })

    it('zero', () => {
      assert.equal(formatCents(0), '0.00')
    })

    it('a negative amount', () => {
      assert.equal(formatCents(-1234), '-12.34')
    })

    it('a fraction of a cent', () => {
      assert.equal(formatCents(150.4), '1.50')
    })
  })

  describe('roundedPercent', () => {
    it('ten percent', () => {
      assert.equal(roundedPercent(1000, 10), 100)
    })

    it('a half cent rounds up', () => {
      assert.equal(roundedPercent(5, 10), 1)
    })

    it('just under a half cent rounds down', () => {
      assert.equal(roundedPercent(4, 10), 0)
    })

    it('a negative amount rounds towards positive infinity on a half', () => {
      assert.equal(roundedPercent(-15, 10), -1)
    })
  })

  describe('sum', () => {
    it('an empty list', () => {
      assert.equal(sum([], (line) => line.total), 0)
    })

    it('two lines', () => {
      assert.equal(sum([{ total: 100 }, { total: 250 }], (line) => line.total), 350)
    })
  })
})
