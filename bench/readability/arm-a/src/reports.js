// reports for the finance team
var db = require('./db')

// sales report. only paid orders
// NB: recalculates from items, the stored numbers were wrong once (2020 incident)
function sales() {
  var rep = { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, revenue: 0, bySku: {} }
  var list = db.DB.ords.filter(function (o) { return o.status == 'paid' })
  for (var i = 0; i < list.length; i++) {
    var o = list[i]
    rep.orders++
    var g = 0
    o.items.forEach(function (it) {
      g += it.price * it.qty
      if (!rep.bySku[it.sku]) rep.bySku[it.sku] = { qty: 0, gross: 0 }
      rep.bySku[it.sku].qty += it.qty
      rep.bySku[it.sku].gross += it.price * it.qty
    })

    var cpD = 0
    var cc = o.cpn ? db.DB.cps[o.cpn.toUpperCase()] : null
    if (cc && g >= cc.min) {
      if (cc.t == 'f') cpD = Math.min(g, cc.v)
      else {
        var e = 0
        for (var j = 0; j < o.items.length; j++) if (!cc.cat || o.items[j].cat === cc.cat) e += o.items[j].price * o.items[j].qty
        cpD = Math.round(e * cc.v / 100)
      }
    }
    var lv = 0
    if (o.tier == 2) lv = Math.round((g - cpD) / 10)
    else if (o.tier == 1) lv = Math.round((g - cpD) / 20)

    var n = g - cpD - lv
    var s = 0
    if (n < 10000) {
      s = o.rg == 'eu' ? 999 : o.rg == 'domestic' ? 499 : 1999
      for (var m = 0; m < o.items.length; m++) if (o.items[m].w > 5) s += 200 * o.items[m].qty
    }
    var tx = o.rg == 'domestic' ? Math.round(n * 23 / 100) : o.rg == 'eu' ? Math.round(n * 20 / 100) : 0

    rep.gross += g
    rep.discounts += cpD + lv
    rep.shipping += s
    rep.tax += tx
    rep.revenue += n + s + tx
  }
  return rep
}

function topProducts(limit) {
  var r = sales()
  var arr = Object.keys(r.bySku).map(function (k) { return { sku: k, qty: r.bySku[k].qty, gross: r.bySku[k].gross } })
  arr.sort(function (a, b) { return b.gross - a.gross })
  return arr.slice(0, limit || 5)
}

module.exports = { sales: sales, topProducts: topProducts }
