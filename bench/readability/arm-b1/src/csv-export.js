var db = require('./db')

function formatCents(cents) {
  return (cents / 100).toFixed(2)
}

function csvEscape(value) {
  value = String(value)
  if (value.indexOf(',') >= 0 || value.indexOf('"') >= 0) return '"' + value.replace(/"/g, '""') + '"'
  return value
}

function ordersCsv() {
  var rows = ['id,customer,region,status,subtotal,discount,shipping,tax,total']
  db.DB.orders.forEach(function (order) {
    rows.push([order.id, order.customerId, order.region, order.status, formatCents(order.subtotal), formatCents(order.discount), formatCents(order.shipping), formatCents(order.tax), formatCents(order.total)].map(csvEscape).join(','))
  })
  return rows.join('\n') + '\n'
}

module.exports = { formatCents: formatCents, csvEscape: csvEscape, ordersCsv: ordersCsv }
