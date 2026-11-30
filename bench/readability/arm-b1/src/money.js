function formatCents(cents) {
  var isNegative = cents < 0
  if (isNegative) cents = -cents
  var centsPart = String(cents % 100)
  if (centsPart.length < 2) centsPart = '0' + centsPart
  return (isNegative ? '-' : '') + Math.floor(cents / 100) + '.' + centsPart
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
