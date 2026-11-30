// shipping calc
// free shipping over 50 EUR
function ship(items, region, amt) {
  if (items.length == 0) return 0
  if (amt >= 10000) return 0
  var base
  if (region == 'domestic') base = 499
  else if (region == 'eu') base = 999
  else base = 1999
  // heavy stuff costs more
  var heavy = 0
  for (var i = 0; i < items.length; i++) {
    if (items[i].w > 5) heavy += 200 * items[i].qty
  }
  return base + heavy
}

module.exports = { ship: ship }
