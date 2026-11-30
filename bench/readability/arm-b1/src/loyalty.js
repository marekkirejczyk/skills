function awardPoints(customer, orderTotal) {
  var points = Math.floor(orderTotal / 100)
  if (customer.lvl == 2) points = points * 2
  customer.pts += points
  return points
}

function revokePoints(customer, points) {
  if (!customer) return
  customer.pts -= points
  if (customer.pts < 0) customer.pts = 0
}

module.exports = { awardPoints: awardPoints, revokePoints: revokePoints }
