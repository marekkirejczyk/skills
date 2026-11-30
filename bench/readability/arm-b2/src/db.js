var fs = require('fs')
var path = require('path')

var DATA_DIR = path.join(__dirname, '..', 'data')

var DB = {
  products: [],
  coupons: {},
  customers: [],
  carts: {},
  orders: [],
  nextCartNumber: 1,
  nextOrderNumber: 1000
}

function resetToSeedData() {
  DB.products = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'products.json'), 'utf8'))
  DB.coupons = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'coupons.json'), 'utf8'))
  DB.customers = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'customers.json'), 'utf8'))
  DB.carts = {}
  DB.orders = []
  DB.nextCartNumber = 1
  DB.nextOrderNumber = 1000
}

function findProduct(sku) {
  for (var i = 0; i < DB.products.length; i++) {
    if (DB.products[i].sku == sku) return DB.products[i]
  }
  return null
}

function findCustomer(id) {
  for (var i = 0; i < DB.customers.length; i++) {
    if (DB.customers[i].id == id) return DB.customers[i]
  }
  return undefined
}

function findCoupon(code) {
  if (!code) return null
  var coupon = DB.coupons[code.toUpperCase()]
  if (!coupon) return null
  return coupon
}

function findOrder(id) {
  var matches = DB.orders.filter(function (order) { return order.id == id })
  if (matches.length == 0) return null
  return matches[0]
}

function nextCartId() {
  return 'k' + (DB.nextCartNumber++)
}

function nextOrderId() {
  return 'O' + (DB.nextOrderNumber++)
}

resetToSeedData()

module.exports = { DB: DB, resetToSeedData: resetToSeedData, findProduct: findProduct, findCustomer: findCustomer, findCoupon: findCoupon, findOrder: findOrder, nextCartId: nextCartId, nextOrderId: nextOrderId }
