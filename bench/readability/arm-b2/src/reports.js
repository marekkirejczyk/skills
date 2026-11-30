var db = require('./db')
var pricing = require('./pricing')

// recalculates from items, the stored numbers were wrong once (2020 incident)
function salesReport() {
  var report = { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, revenue: 0, bySku: {} }
  var paidOrders = db.DB.orders.filter(function (order) { return order.status == 'paid' })
  for (var i = 0; i < paidOrders.length; i++) {
    var order = paidOrders[i]
    report.orders++
    order.items.forEach(function (item) {
      if (!report.bySku[item.sku]) report.bySku[item.sku] = { qty: 0, gross: 0 }
      report.bySku[item.sku].qty += item.qty
      report.bySku[item.sku].gross += pricing.lineTotal(item)
    })

    var prices = pricing.priceItems({ items: order.items, coupon: db.findCoupon(order.couponCode), tierLevel: order.tierLevel, region: order.region })
    report.gross += prices.subtotal
    report.discounts += prices.discount
    report.shipping += prices.shipping
    report.tax += prices.tax
    report.revenue += prices.total
  }
  return report
}

function topProducts(limit) {
  var report = salesReport()
  var products = Object.keys(report.bySku).map(function (sku) { return { sku: sku, qty: report.bySku[sku].qty, gross: report.bySku[sku].gross } })
  products.sort(function (a, b) { return b.gross - a.gross })
  return products.slice(0, limit || 5)
}

module.exports = { salesReport: salesReport, topProducts: topProducts }
