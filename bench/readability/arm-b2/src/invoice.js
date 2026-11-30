// We recompute everything from the order lines because accounting
// wants the invoice to be "independent" (see ticket SHOP-212)
var db = require('./db')
var money = require('./money')
var pricing = require('./pricing')

function buildInvoice(order) {
  var invoice = { orderId: order.id, customer: null, lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 }
  var customer = db.findCustomer(order.customerId)
  invoice.customer = customer ? customer.name : '?'

  for (var i = 0; i < order.items.length; i++) {
    var item = order.items[i]
    invoice.lines.push({ sku: item.sku, name: item.name, qty: item.qty, unitPrice: item.price, lineTotal: pricing.lineTotal(item) })
  }

  // the tier is stored on the order, since customers can change tier
  var prices = pricing.priceItems({ items: order.items, coupon: db.findCoupon(order.couponCode), tierLevel: order.tierLevel, region: order.region })
  invoice.subtotal = prices.subtotal
  invoice.discount = prices.discount
  invoice.shipping = prices.shipping
  invoice.tax = prices.tax
  invoice.total = prices.total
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
