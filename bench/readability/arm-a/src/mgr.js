// manager - handles products and customers stuff
var db = require('./db')
var h = require('./helpers')

function listProducts(q) {
  var res = db.DB.prods.slice()
  if (q.cat) res = res.filter(function (p) { return p.cat == q.cat })
  if (q.q) {
    var s = q.q.toLowerCase()
    res = res.filter(function (p) { return p.name.toLowerCase().indexOf(s) >= 0 })
  }
  if (q.sort == 'price') res.sort(function (a, b) { return a.price - b.price })
  if (q.sort == 'name') res.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0 })
  return res.map(pub)
}

function pub(p) {
  return { sku: p.sku, name: p.name, price: p.price, category: p.cat, weight: p.w, inStock: p.stock > 0 }
}

function customer(id) {
  var c = db.gc(id)
  if (!c) return null
  return { id: c.id, name: c.name, tier: h.tierName(c.lvl), points: c.pts }
}

function ordersCsv() {
  var u2 = require('./utils2')
  var rows = ['id,customer,region,status,subtotal,discount,shipping,tax,total']
  db.DB.ords.forEach(function (o) {
    rows.push([o.id, o.cust, o.rg, o.status, u2.money(o.subtotal), u2.money(o.discount), u2.money(o.shipping), u2.money(o.tax), u2.money(o.total)].map(u2.csvEscape).join(','))
  })
  return rows.join('\n') + '\n'
}

module.exports = { listProducts: listProducts, pub: pub, customer: customer, ordersCsv: ordersCsv }
