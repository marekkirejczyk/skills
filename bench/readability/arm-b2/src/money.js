function formatCents(cents) {
  return (cents / 100).toFixed(2)
}

function roundedPercent(amount, percent) {
  return Math.round(amount * percent / 100)
}

function sum(list, valueOf) {
  var total = 0
  for (var i = 0; i < list.length; i++) total += valueOf(list[i])
  return total
}

module.exports = { formatCents: formatCents, roundedPercent: roundedPercent, sum: sum }
