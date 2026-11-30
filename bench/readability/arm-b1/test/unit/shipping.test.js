const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { shippingCost } = require('../../src/shipping')

const MUG = { qty: 1, weight: 0.4 }

describe('shippingCost', () => {
  it('no items', () => {
    assert.equal(shippingCost([], 'domestic', 0), 0)
  })

  it('domestic', () => {
    assert.equal(shippingCost([MUG], 'domestic', 899), 499)
  })

  it('eu', () => {
    assert.equal(shippingCost([MUG], 'eu', 899), 999)
  })

  it('world', () => {
    assert.equal(shippingCost([MUG], 'world', 899), 1999)
  })

  it('an unknown region', () => {
    assert.equal(shippingCost([MUG], 'mars', 899), 1999)
  })

  it('one cent below free shipping', () => {
    assert.equal(shippingCost([MUG], 'domestic', 9999), 499)
  })

  it('exactly at free shipping', () => {
    assert.equal(shippingCost([MUG], 'domestic', 10000), 0)
  })

  it('one cent above free shipping', () => {
    assert.equal(shippingCost([MUG], 'domestic', 10001), 0)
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
    assert.equal(shippingCost([{ qty: 1, weight: 6 }, MUG, { qty: 2, weight: 9 }], 'eu', 899), 1599)
  })
})
