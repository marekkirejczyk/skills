const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { listProducts, productView } = require('../../src/catalog')
const { freshShop } = require('../support/shop')

function skusOf(products) {
  return products.map((product) => product.sku)
}

describe('catalog', () => {
  beforeEach(() => freshShop())

  describe('listProducts', () => {
    it('no query', () => {
      assert.deepEqual(skusOf(listProducts({})), ['P100', 'P200', 'P300', 'P400', 'P500', 'P600', 'P700'])
    })

    it('a category', () => {
      assert.deepEqual(listProducts({ cat: 'grocery' }), [
        { sku: 'P100', name: 'Coffee beans 1kg', price: 2499, category: 'grocery', weight: 1, inStock: true },
        { sku: 'P400', name: 'Tea sampler', price: 1599, category: 'grocery', weight: 0.5, inStock: true },
      ])
    })

    it('a search in another case', () => {
      assert.deepEqual(skusOf(listProducts({ q: 'TEA' })), ['P400'])
    })

    it('a search with no match', () => {
      assert.deepEqual(skusOf(listProducts({ q: 'sofa' })), [])
    })

    it('sorted by price', () => {
      assert.deepEqual(skusOf(listProducts({ sort: 'price' })), ['P600', 'P300', 'P400', 'P100', 'P700', 'P500', 'P200'])
    })

    it('sorted by name', () => {
      assert.deepEqual(skusOf(listProducts({ sort: 'name' })), ['P100', 'P200', 'P600', 'P500', 'P700', 'P300', 'P400'])
    })

    it('an unknown sort', () => {
      assert.deepEqual(skusOf(listProducts({ sort: 'weight' })), ['P100', 'P200', 'P300', 'P400', 'P500', 'P600', 'P700'])
    })

    it('a category, a search and a sort together', () => {
      assert.deepEqual(skusOf(listProducts({ cat: 'kitchen', q: 'e', sort: 'price' })), ['P600'])
    })
  })

  describe('productView', () => {
    it('a product in stock', () => {
      assert.deepEqual(productView({ sku: 'P300', name: 'Mug', price: 899, cat: 'kitchen', w: 0.4, stock: 1 }), { sku: 'P300', name: 'Mug', price: 899, category: 'kitchen', weight: 0.4, inStock: true })
    })

    it('a product out of stock', () => {
      assert.deepEqual(productView({ sku: 'P300', name: 'Mug', price: 899, cat: 'kitchen', w: 0.4, stock: 0 }), { sku: 'P300', name: 'Mug', price: 899, category: 'kitchen', weight: 0.4, inStock: false })
    })
  })
})
