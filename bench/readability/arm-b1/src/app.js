var http = require('http')
var url = require('url')
var db = require('./db')
var validation = require('./validation')
var cart = require('./cart')
var orders = require('./orders')
var coupons = require('./coupons')
var invoice = require('./invoice')
var reports = require('./reports')
var catalog = require('./catalog')
var customers = require('./customers')
var csvExport = require('./csv-export')
var inventory = require('./inventory')

function send(res, status, payload) {
  if (typeof payload == 'string') {
    res.writeHead(status, { 'Content-Type': 'text/plain' })
    res.end(payload)
    return
  }
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(payload))
}

function readJsonBody(req, callback) {
  var text = ''
  req.on('data', function (chunk) { text += chunk })
  req.on('end', function () {
    if (!text) return callback(null, {})
    try { callback(null, JSON.parse(text)) } catch (error) { callback(error) }
  })
}

function withJsonBody(req, res, handler) {
  readJsonBody(req, function (error, input) {
    if (error) return send(res, 400, { error: 'bad json' })
    handler(input)
  })
}

function handleRequest(req, res) {
  var requestUrl = url.parse(req.url, true)
  var path = requestUrl.pathname
  var parts = path.split('/').filter(function (part) { return part })
  var method = req.method

  if (method == 'GET' && path == '/products') return send(res, 200, catalog.listProducts(requestUrl.query))
  if (method == 'GET' && parts[0] == 'products' && parts.length == 2) {
    var product = db.findProduct(parts[1])
    if (!product) return send(res, 404, { error: 'not found' })
    return send(res, 200, catalog.productView(product))
  }

  if (method == 'POST' && path == '/carts') {
    return withJsonBody(req, res, function (input) {
      if (!db.findCustomer(input.customerId)) return send(res, 400, { error: 'unknown customer' })
      if (!validation.isKnownRegion(input.region)) return send(res, 400, { error: 'bad region' })
      var createdCart = cart.createCart(input.customerId, input.region)
      send(res, 201, { id: createdCart.id })
    })
  }
  if (parts[0] == 'carts' && parts.length >= 2) {
    var requestedCart = cart.findCart(parts[1])
    if (!requestedCart) return send(res, 404, { error: 'no cart' })
    if (method == 'GET' && parts.length == 2) return send(res, 200, cart.priceCart(requestedCart))
    if (method == 'POST' && parts[2] == 'items') {
      return withJsonBody(req, res, function (input) {
        if (requestedCart.isCheckedOut) return send(res, 409, { error: 'cart closed' })
        if (!validation.isPositiveInteger(input.qty)) return send(res, 400, { error: 'bad qty' })
        var addError = cart.addItem(requestedCart, input.sku, input.qty)
        if (addError == 'no such product') return send(res, 404, { error: addError })
        if (addError) return send(res, 409, { error: addError })
        send(res, 200, cart.priceCart(requestedCart))
      })
    }
    if (method == 'DELETE' && parts[2] == 'items' && parts[3]) {
      cart.removeItem(requestedCart, parts[3])
      return send(res, 200, cart.priceCart(requestedCart))
    }
    if (method == 'POST' && parts[2] == 'coupon') {
      return withJsonBody(req, res, function (input) {
        var pricedCart = cart.priceCart(requestedCart)
        var couponError = coupons.couponError(input.code, pricedCart.subtotal)
        if (couponError) return send(res, 400, { error: couponError })
        requestedCart.couponCode = input.code.toUpperCase()
        send(res, 200, cart.priceCart(requestedCart))
      })
    }
  }

  // used by the frontend's shipping widget
  if (method == 'GET' && path == '/shipping-quote') {
    var quotedCart = cart.findCart(requestUrl.query.cartId)
    if (!quotedCart) return send(res, 404, { error: 'no cart' })
    var pricedCart = cart.priceCart(quotedCart)
    var discountedSubtotal = pricedCart.subtotal - pricedCart.discount
    var shippingCost = 0
    if (quotedCart.items.length > 0 && discountedSubtotal < 10000) {
      shippingCost = quotedCart.region == 'domestic' ? 499 : quotedCart.region == 'eu' ? 999 : 1999
      quotedCart.items.forEach(function (item) {
        var product = db.findProduct(item.sku)
        if (product.w > 5) shippingCost += 200 * item.qty
      })
    }
    return send(res, 200, { shipping: shippingCost, freeFrom: 10000, missing: discountedSubtotal >= 10000 ? 0 : 10000 - discountedSubtotal })
  }

  if (method == 'POST' && path == '/checkout') {
    return withJsonBody(req, res, function (input) {
      var placed = orders.placeOrder(cart.findCart(input.cartId))
      if (placed.error) return send(res, placed.status, { error: placed.error })
      var order = placed.order
      send(res, 201, { id: order.id, subtotal: order.subtotal, discount: order.discount, shipping: order.shipping, tax: order.tax, total: order.total, points: order.points })
    })
  }

  if (parts[0] == 'orders' && method == 'POST' && parts[2] == 'cancel') {
    var cancelled = orders.cancelOrder(parts[1])
    if (cancelled.error) return send(res, cancelled.status, { error: cancelled.error })
    return send(res, 200, { id: cancelled.order.id, status: cancelled.order.status })
  }
  if (parts[0] == 'orders' && method == 'GET' && parts[2] == 'invoice') {
    var invoicedOrder = db.findOrder(parts[1])
    if (!invoicedOrder) return send(res, 404, { error: 'not found' })
    var builtInvoice = invoice.buildInvoice(invoicedOrder)
    if (requestUrl.query.format == 'text') return send(res, 200, invoice.invoiceText(builtInvoice))
    delete builtInvoice.customer
    return send(res, 200, builtInvoice)
  }
  if (method == 'GET' && path == '/orders.csv') return send(res, 200, csvExport.ordersCsv())

  if (method == 'GET' && parts[0] == 'customers' && parts[1]) {
    var customer = customers.customerView(parts[1])
    if (!customer) return send(res, 404, { error: 'not found' })
    return send(res, 200, customer)
  }

  if (method == 'GET' && path == '/reports/sales') return send(res, 200, reports.salesReport())
  if (method == 'GET' && path == '/reports/top') return send(res, 200, reports.topProducts(Number(requestUrl.query.limit) || 5))

  if (method == 'POST' && path == '/admin/restock') {
    return withJsonBody(req, res, function (input) {
      if (!validation.isPositiveInteger(input.qty)) return send(res, 400, { error: 'bad qty' })
      var restockError = inventory.restock(input.sku, input.qty)
      if (restockError) return send(res, 404, { error: restockError })
      send(res, 200, catalog.productView(db.findProduct(input.sku)))
    })
  }
  if (method == 'POST' && path == '/admin/reset') {
    db.resetToSeedData()
    return send(res, 200, { ok: true })
  }

  send(res, 404, { error: 'not found' })
}

function createServer() {
  return http.createServer(function (req, res) {
    try { handleRequest(req, res) } catch (error) {
      console.log('ERR', error)
      send(res, 500, { error: 'internal' })
    }
  })
}

module.exports = { createServer: createServer }
