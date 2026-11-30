var db = require('./db')

function checkStock(items) {
  for (var i = 0; i < items.length; i++) {
    var p = db.gp(items[i].sku)
    if (p.stock < items[i].qty) return 'not enough stock for ' + p.sku
  }
  return null
}

function take(items) {
  items.forEach(function (it) {
    db.gp(it.sku).stock -= it.qty
  })
}

function giveBack(items) {
  items.forEach(function (it) {
    db.gp(it.sku).stock += it.qty
  })
}

function restock(sku, n) {
  var p = db.gp(sku)
  if (!p) return 'no such product'
  p.stock += n
  return null
}

module.exports = { checkStock: checkStock, take: take, giveBack: giveBack, restock: restock }
