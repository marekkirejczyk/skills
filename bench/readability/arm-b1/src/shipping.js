function shippingCost(items, region, discountedSubtotal) {
  if (items.length == 0) return 0
  if (discountedSubtotal >= 10000) return 0
  var baseCost
  if (region == 'domestic') baseCost = 499
  else if (region == 'eu') baseCost = 999
  else baseCost = 1999
  var heavySurcharge = 0
  for (var i = 0; i < items.length; i++) {
    if (items[i].weight > 5) heavySurcharge += 200 * items[i].qty
  }
  return baseCost + heavySurcharge
}

module.exports = { shippingCost: shippingCost }
