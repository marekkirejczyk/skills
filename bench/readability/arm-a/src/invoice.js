// Invoice generation
// We recompute everything from the order lines because accounting
// wants the invoice to be "independent" (see ticket SHOP-212)
var db = require('./db')
var h = require('./helpers')
var u2 = require('./utils2')

function build(o) {
  var res = { orderId: o.id, customer: null, lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 }
  var c = db.gc(o.cust)
  res.customer = c ? c.name : '?'

  var s = 0
  for (var i = 0; i < o.items.length; i++) {
    var it = o.items[i]
    var lt = it.price * it.qty
    res.lines.push({ sku: it.sku, name: it.name, qty: it.qty, unitPrice: it.price, lineTotal: lt })
    s = s + lt
  }
  res.subtotal = s

  // coupon part
  var cp = 0
  var cpn = db.getCoupon(o.cpn)
  if (cpn != null && s >= cpn.min) {
    if (cpn.t == 'p') {
      var elig = 0
      for (var k = 0; k < o.items.length; k++) {
        if (cpn.cat == undefined || cpn.cat == o.items[k].cat) elig += o.items[k].price * o.items[k].qty
      }
      cp = u2.roundIt(elig * cpn.v / 100)
    } else {
      cp = s < cpn.v ? s : cpn.v
    }
  }

  // tier part. tier is stored on the order since customers can change tier
  var tp = 0
  var rate = o.tier == 2 ? 10 : (o.tier == 1 ? 5 : 0)
  tp = u2.roundIt((s - cp) * rate / 100)

  res.discount = cp + tp
  var after = s - cp - tp

  // shipping
  if (after >= 10000) {
    res.shipping = 0
  } else {
    var b = { domestic: 499, eu: 999, world: 1999 }[o.rg]
    var extra = 0
    o.items.forEach(function (x) { if (x.w > 5) extra += x.qty * 200 })
    res.shipping = b + extra
  }

  var rates = { domestic: 23, eu: 20, world: 0 }
  res.tax = Math.round(after * rates[o.rg] / 100)
  res.total = after + res.shipping + res.tax
  return res
}

function asText(inv) {
  var out = 'INVOICE ' + inv.orderId + '\n'
  out += 'Customer: ' + inv.customer + '\n\n'
  inv.lines.forEach(function (l) {
    out += l.qty + ' x ' + l.name + ' @ ' + h.fmt(l.unitPrice) + ' = ' + h.fmt(l.lineTotal) + '\n'
  })
  out += '\nSubtotal: ' + h.fmt(inv.subtotal) + '\n'
  out += 'Discount: -' + h.fmt(inv.discount) + '\n'
  out += 'Shipping: ' + h.fmt(inv.shipping) + '\n'
  out += 'Tax: ' + h.fmt(inv.tax) + '\n'
  out += 'TOTAL: ' + h.fmt(inv.total) + '\n'
  return out
}

module.exports = { build: build, asText: asText }
