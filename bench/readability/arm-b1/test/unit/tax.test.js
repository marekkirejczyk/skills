const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { taxFor, percentFor } = require('../../src/tax')

describe('tax', () => {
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

  describe('percentFor', () => {
    it('domestic', () => {
      assert.equal(percentFor('domestic'), 23)
    })

    it('world', () => {
      assert.equal(percentFor('world'), 0)
    })

    it('an unknown region', () => {
      assert.equal(percentFor('mars'), 0)
    })
  })
})
