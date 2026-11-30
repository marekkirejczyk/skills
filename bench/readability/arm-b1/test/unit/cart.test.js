const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const cart = require('../../src/cart')
const { NOW, clock, freshShop, addProduct, addCoupon, cartWith } = require('../support/shop')

describe('cart', () => {
  let shop
  beforeEach(() => { shop = freshShop() })

  describe('createCart', () => {
    it('a cart for a customer', () => {
      const customerCart = cart.createCart('c3', 'domestic', clock)

      assert.deepEqual(customerCart, { id: 'k1', customerId: 'c3', region: 'domestic', items: [], couponCode: null, createdAt: NOW })
      assert.deepEqual(shop.carts, { k1: customerCart })
    })
  })

  describe('findCart', () => {
    it('a known cart', () => {
      const customerCart = cart.createCart('c3', 'domestic', clock)

      assert.equal(cart.findCart('k1'), customerCart)
    })

    it('an unknown cart', () => {
      assert.equal(cart.findCart('nope'), null)
    })
  })

  describe('addItem', () => {
    it('a new product', () => {
      const customerCart = cartWith('c3', 'domestic', [])

      assert.equal(cart.addItem(customerCart, 'P300', 2), null)
      assert.deepEqual(customerCart.items, [{ sku: 'P300', qty: 2 }])
    })

    it('a product already in the cart', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 2]])

      assert.equal(cart.addItem(customerCart, 'P300', 3), null)
      assert.deepEqual(customerCart.items, [{ sku: 'P300', qty: 5 }])
    })

    it('an unknown product', () => {
      const customerCart = cartWith('c3', 'domestic', [])

      assert.equal(cart.addItem(customerCart, 'NOPE', 1), 'no such product')
      assert.deepEqual(customerCart.items, [])
    })

    it('exactly the stock', () => {
      const customerCart = cartWith('c3', 'domestic', [])

      assert.equal(cart.addItem(customerCart, 'P500', 15), null)
      assert.deepEqual(customerCart.items, [{ sku: 'P500', qty: 15 }])
    })

    it('one more than the stock', () => {
      const customerCart = cartWith('c3', 'domestic', [])

      assert.equal(cart.addItem(customerCart, 'P500', 16), 'not enough stock')
      assert.deepEqual(customerCart.items, [])
    })

    it('a product in the cart topped up past the stock', () => {
      const customerCart = cartWith('c3', 'domestic', [['P500', 10]])

      assert.equal(cart.addItem(customerCart, 'P500', 6), 'not enough stock')
      assert.deepEqual(customerCart.items, [{ sku: 'P500', qty: 10 }])
    })
  })

  describe('removeItem', () => {
    it('a product in the cart', () => {
      const customerCart = cartWith('c3', 'domestic', [['P500', 1], ['P300', 1]])

      cart.removeItem(customerCart, 'P500')

      assert.deepEqual(customerCart.items, [{ sku: 'P300', qty: 1 }])
    })

    it('a product not in the cart', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 1]])

      cart.removeItem(customerCart, 'P500')

      assert.deepEqual(customerCart.items, [{ sku: 'P300', qty: 1 }])
    })
  })

  describe('priceCart', () => {
    it('an empty cart', () => {
      const customerCart = cartWith('c3', 'domestic', [])

      assert.deepEqual(cart.priceCart(customerCart), { id: 'k1', items: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0, coupon: null })
    })

    it('a basic customer', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 2]])

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P300', name: 'Mug', qty: 2, price: 899, total: 1798 }],
        subtotal: 1798,
        discount: 0,
        shipping: 499,
        tax: 414,
        total: 2711,
        coupon: null,
      })
    })

    it('a silver customer to the world', () => {
      const customerCart = cartWith('c2', 'world', [['P200', 1]])

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P200', name: 'Espresso machine', qty: 1, price: 34900, total: 34900 }],
        subtotal: 34900,
        discount: 1745,
        shipping: 0,
        tax: 0,
        total: 33155,
        coupon: null,
      })
    })

    it('a gold customer with a percent coupon', () => {
      const customerCart = cartWith('c1', 'domestic', [['P100', 2], ['P300', 1]], 'SAVE10')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [
          { sku: 'P100', name: 'Coffee beans 1kg', qty: 2, price: 2499, total: 4998 },
          { sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 },
        ],
        subtotal: 5897,
        discount: 1121,
        shipping: 499,
        tax: 1098,
        total: 6373,
        coupon: 'SAVE10',
      })
    })

    it('a fixed coupon', () => {
      const customerCart = cartWith('c3', 'eu', [['P100', 1]], 'FIVER')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P100', name: 'Coffee beans 1kg', qty: 1, price: 2499, total: 2499 }],
        subtotal: 2499,
        discount: 500,
        shipping: 999,
        tax: 400,
        total: 3398,
        coupon: 'FIVER',
      })
    })

    it('a fixed coupon worth more than the subtotal', () => {
      addCoupon('TENOFF', { t: 'f', v: 1000, min: 0 })
      const customerCart = cartWith('c3', 'domestic', [['P600', 1]], 'TENOFF')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P600', name: 'Filter papers', qty: 1, price: 399, total: 399 }],
        subtotal: 399,
        discount: 399,
        shipping: 499,
        tax: 0,
        total: 499,
        coupon: 'TENOFF',
      })
    })

    it('a coupon below its minimum spend', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 1]], 'SAVE10')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 }],
        subtotal: 899,
        discount: 0,
        shipping: 499,
        tax: 207,
        total: 1605,
        coupon: 'SAVE10',
      })
    })

    it('a category coupon', () => {
      const customerCart = cartWith('c3', 'domestic', [['P100', 1], ['P300', 1]], 'GROCERY20')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [
          { sku: 'P100', name: 'Coffee beans 1kg', qty: 1, price: 2499, total: 2499 },
          { sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 },
        ],
        subtotal: 3398,
        discount: 500,
        shipping: 499,
        tax: 667,
        total: 4064,
        coupon: 'GROCERY20',
      })
    })

    it('a coupon that no longer exists', () => {
      const customerCart = cartWith('c3', 'domestic', [['P300', 1]], 'GONE')

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 }],
        subtotal: 899,
        discount: 0,
        shipping: 499,
        tax: 207,
        total: 1605,
        coupon: 'GONE',
      })
    })

    it('a customer who no longer exists', () => {
      const customerCart = cartWith('ghost', 'domestic', [['P300', 1]])

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'P300', name: 'Mug', qty: 1, price: 899, total: 899 }],
        subtotal: 899,
        discount: 0,
        shipping: 499,
        tax: 207,
        total: 1605,
        coupon: null,
      })
    })

    it('heavy items below free shipping', () => {
      addProduct({ sku: 'T1', name: 'Anvil', price: 1000, w: 6 })
      const customerCart = cartWith('c3', 'world', [['T1', 2]])

      assert.deepEqual(cart.priceCart(customerCart), {
        id: 'k1',
        items: [{ sku: 'T1', name: 'Anvil', qty: 2, price: 1000, total: 2000 }],
        subtotal: 2000,
        discount: 0,
        shipping: 2399,
        tax: 0,
        total: 4399,
        coupon: null,
      })
    })
  })
})
