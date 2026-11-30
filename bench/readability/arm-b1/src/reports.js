var db = require('./db')

// recalculates from items, the stored numbers were wrong once (2020 incident)
function salesReport() {
  var report = { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, revenue: 0, bySku: {} }
  var paidOrders = db.DB.orders.filter(function (order) { return order.status == 'paid' })
  for (var i = 0; i < paidOrders.length; i++) {
    var order = paidOrders[i]
    report.orders++
    var subtotal = 0
    order.items.forEach(function (item) {
      subtotal += item.price * item.qty
      if (!report.bySku[item.sku]) report.bySku[item.sku] = { qty: 0, gross: 0 }
      report.bySku[item.sku].qty += item.qty
      report.bySku[item.sku].gross += item.price * item.qty
    })

    var couponDiscount = 0
    var coupon = order.couponCode ? db.DB.coupons[order.couponCode.toUpperCase()] : null
    if (coupon && subtotal >= coupon.min) {
      if (coupon.t == 'f') couponDiscount = Math.min(subtotal, coupon.v)
      else {
        var eligibleSubtotal = 0
        for (var j = 0; j < order.items.length; j++) if (!coupon.cat || order.items[j].category === coupon.cat) eligibleSubtotal += order.items[j].price * order.items[j].qty
        couponDiscount = Math.round(eligibleSubtotal * coupon.v / 100)
      }
    }
    var tierDiscount = 0
    if (order.tierLevel == 2) tierDiscount = Math.round((subtotal - couponDiscount) / 10)
    else if (order.tierLevel == 1) tierDiscount = Math.round((subtotal - couponDiscount) / 20)

    var discountedSubtotal = subtotal - couponDiscount - tierDiscount
    var shippingCost = 0
    if (discountedSubtotal < 10000) {
      shippingCost = order.region == 'eu' ? 999 : order.region == 'domestic' ? 499 : 1999
      for (var m = 0; m < order.items.length; m++) if (order.items[m].weight > 5) shippingCost += 200 * order.items[m].qty
    }
    var tax = order.region == 'domestic' ? Math.round(discountedSubtotal * 23 / 100) : order.region == 'eu' ? Math.round(discountedSubtotal * 20 / 100) : 0

    report.gross += subtotal
    report.discounts += couponDiscount + tierDiscount
    report.shipping += shippingCost
    report.tax += tax
    report.revenue += discountedSubtotal + shippingCost + tax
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
