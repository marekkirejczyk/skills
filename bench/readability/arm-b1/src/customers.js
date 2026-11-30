var db = require('./db')

function tierName(level) {
  if (level == 2) return 'gold'
  if (level == 1) return 'silver'
  return 'basic'
}

function customerView(id) {
  var customer = db.findCustomer(id)
  if (!customer) return null
  return { id: customer.id, name: customer.name, tier: tierName(customer.lvl), points: customer.pts }
}

module.exports = { tierName: tierName, customerView: customerView }
