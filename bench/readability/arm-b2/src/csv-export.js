var db = require('./db')
var money = require('./money')

function csvEscape(value) {
  value = String(value)
  if (value.indexOf(',') >= 0 || value.indexOf('"') >= 0) return '"' + value.replace(/"/g, '""') + '"'
  return value
}

function ordersCsv() {
  var rows = ['id,customer,region,status,subtotal,discount,shipping,tax,total']
  db.DB.orders.forEach(function (order) {
    rows.push([order.id, order.customerId, order.region, order.status, money.formatCents(order.subtotal), money.formatCents(order.discount), money.formatCents(order.shipping), money.formatCents(order.tax), money.formatCents(order.total)].map(csvEscape).join(','))
  })
  return rows.join('\n') + '\n'
}

module.exports = { csvEscape: csvEscape, ordersCsv: ordersCsv }
