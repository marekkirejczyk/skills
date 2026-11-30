var db = require('./db')

function stockError(items) {
  for (var i = 0; i < items.length; i++) {
    var product = db.findProduct(items[i].sku)
    if (product.stock < items[i].qty) return 'not enough stock for ' + product.sku
  }
  return null
}

function takeStock(items) {
  items.forEach(function (item) {
    db.findProduct(item.sku).stock -= item.qty
  })
}

function returnStock(items) {
  items.forEach(function (item) {
    db.findProduct(item.sku).stock += item.qty
  })
}

function restock(sku, quantity) {
  var product = db.findProduct(sku)
  if (!product) return 'no such product'
  product.stock += quantity
  return null
}

module.exports = { stockError: stockError, takeStock: takeStock, returnStock: returnStock, restock: restock }
