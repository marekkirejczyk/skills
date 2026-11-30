const { createServer } = require('../../src/app')

async function startApp() {
  const server = createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  // fetch loads its HTTP client on first use; paying that here keeps it out of whichever test runs first
  await fetch(url + '/warm-up')
  return { url, close: () => new Promise((resolve) => server.close(resolve)) }
}

async function resetShop(app) {
  await fetch(app.url + '/admin/reset', { method: 'POST' })
}

async function post(app, path, body) {
  const response = await fetch(app.url + path, { method: 'POST', body: JSON.stringify(body) })
  return response.json()
}

async function openCart(app, { customerId, region, items = [], couponCode }) {
  const { id } = await post(app, '/carts', { customerId, region })
  for (const [sku, qty] of items) await post(app, '/carts/' + id + '/items', { sku, qty })
  if (couponCode) await post(app, '/carts/' + id + '/coupon', { code: couponCode })
  return id
}

async function placeOrder(app, cart) {
  const cartId = await openCart(app, cart)
  return post(app, '/checkout', { cartId })
}

module.exports = { startApp, resetShop, openCart, placeOrder }
