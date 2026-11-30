// We recompute everything from the order lines because accounting
// wants the invoice to be "independent" (see ticket SHOP-212)
var db = require('./db')
var money = require('./money')

function buildInvoice(order) {
  var invoice = { orderId: order.id, customer: null, lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 }
  var customer = db.findCustomer(order.customerId)
  invoice.customer = customer ? customer.name : '?'

  var subtotal = 0
  for (var i = 0; i < order.items.length; i++) {
    var item = order.items[i]
    var lineTotal = item.price * item.qty
    invoice.lines.push({ sku: item.sku, name: item.name, qty: item.qty, unitPrice: item.price, lineTotal: lineTotal })
    subtotal = subtotal + lineTotal
  }
  invoice.subtotal = subtotal

  var couponDiscount = 0
  var coupon = db.findCoupon(order.couponCode)
  if (coupon != null && subtotal >= coupon.min) {
    if (coupon.t == 'p') {
      var eligibleSubtotal = 0
      for (var k = 0; k < order.items.length; k++) {
        if (coupon.cat == undefined || coupon.cat == order.items[k].category) eligibleSubtotal += order.items[k].price * order.items[k].qty
      }
      couponDiscount = Math.round(eligibleSubtotal * coupon.v / 100)
    } else {
      couponDiscount = subtotal < coupon.v ? subtotal : coupon.v
    }
  }

  // the tier is stored on the order, since customers can change tier
  var tierDiscount = 0
  var tierPercent = order.tierLevel == 2 ? 10 : (order.tierLevel == 1 ? 5 : 0)
  tierDiscount = Math.round((subtotal - couponDiscount) * tierPercent / 100)

  invoice.discount = couponDiscount + tierDiscount
  var discountedSubtotal = subtotal - couponDiscount - tierDiscount

  if (discountedSubtotal >= 10000) {
    invoice.shipping = 0
  } else {
    var baseShipping = { domestic: 499, eu: 999, world: 1999 }[order.region]
    var heavySurcharge = 0
    order.items.forEach(function (item) { if (item.weight > 5) heavySurcharge += item.qty * 200 })
    invoice.shipping = baseShipping + heavySurcharge
  }

  var taxPercentByRegion = { domestic: 23, eu: 20, world: 0 }
  invoice.tax = Math.round(discountedSubtotal * taxPercentByRegion[order.region] / 100)
  invoice.total = discountedSubtotal + invoice.shipping + invoice.tax
  return invoice
}

function invoiceText(invoice) {
  var text = 'INVOICE ' + invoice.orderId + '\n'
  text += 'Customer: ' + invoice.customer + '\n\n'
  invoice.lines.forEach(function (line) {
    text += line.qty + ' x ' + line.name + ' @ ' + money.formatCents(line.unitPrice) + ' = ' + money.formatCents(line.lineTotal) + '\n'
  })
  text += '\nSubtotal: ' + money.formatCents(invoice.subtotal) + '\n'
  text += 'Discount: -' + money.formatCents(invoice.discount) + '\n'
  text += 'Shipping: ' + money.formatCents(invoice.shipping) + '\n'
  text += 'Tax: ' + money.formatCents(invoice.tax) + '\n'
  text += 'TOTAL: ' + money.formatCents(invoice.total) + '\n'
  return text
}

module.exports = { buildInvoice: buildInvoice, invoiceText: invoiceText }
