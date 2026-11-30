const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { isNumber, isPositiveInteger, isKnownRegion } = require('../../src/validation')

describe('validation', () => {
  describe('isNumber', () => {
    it('a number', () => {
      assert.equal(isNumber(1.5), true)
    })

    it('NaN', () => {
      assert.equal(isNumber(NaN), false)
    })

    it('a numeric string', () => {
      assert.equal(isNumber('1'), false)
    })
  })

  describe('isPositiveInteger', () => {
    it('one', () => {
      assert.equal(isPositiveInteger(1), true)
    })

    it('zero', () => {
      assert.equal(isPositiveInteger(0), false)
    })

    it('a negative integer', () => {
      assert.equal(isPositiveInteger(-1), false)
    })

    it('a fraction', () => {
      assert.equal(isPositiveInteger(1.5), false)
    })

    it('a numeric string', () => {
      assert.equal(isPositiveInteger('1'), false)
    })
  })

  describe('isKnownRegion', () => {
    it('domestic', () => {
      assert.equal(isKnownRegion('domestic'), true)
    })

    it('eu', () => {
      assert.equal(isKnownRegion('eu'), true)
    })

    it('world', () => {
      assert.equal(isKnownRegion('world'), true)
    })

    it('an unknown region', () => {
      assert.equal(isKnownRegion('mars'), false)
    })

    it('a known region in upper case', () => {
      assert.equal(isKnownRegion('EU'), false)
    })

    it('no region', () => {
      assert.equal(isKnownRegion(undefined), false)
    })
  })
})
