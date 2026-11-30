var money = require('./money')

// rates as of 2021
var TAX_PERCENT_BY_REGION = { domestic: 23, eu: 20, world: 0 }
var FREE_SHIPPING_FROM = 10000

function taxFor(amount, region) {
  var percent = TAX_PERCENT_BY_REGION[region]
  if (percent == undefined) percent = 0
  return Math.round(amount * percent / 100)
}

function taxPercentFor(region) {
  return TAX_PERCENT_BY_REGION[region] || 0
}

function shippingCost(items, region, discountedSubtotal) {
  if (items.length == 0) return 0
  if (discountedSubtotal >= FREE_SHIPPING_FROM) return 0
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

function lineTotal(item) {
  return item.price * item.qty
}

// Coupon records keep the keys of data/coupons.json: t is 'f' for a fixed amount
// off or 'p' for a percentage off, v is that amount in cents or that percentage,
// min is the minimum subtotal in cents, and cat limits a percentage coupon to one
// product category. Items need price, qty and category.
function couponDiscount(coupon, items) {
  if (!coupon) return 0
  var subtotal = money.sum(items, lineTotal)
  if (subtotal < coupon.min) return 0
  if (coupon.t == 'f') return Math.min(coupon.v, subtotal)
  var eligibleItems = items.filter(function (item) { return !coupon.cat || item.category == coupon.cat })
  return money.roundedPercent(money.sum(eligibleItems, lineTotal), coupon.v)
}

function tierDiscount(amount, tierLevel) {
  if (tierLevel == 2) return money.roundedPercent(amount, 10)
  if (tierLevel == 1) return money.roundedPercent(amount, 5)
  return 0
}

// items need price, qty, category and weight
function priceItems({ items, coupon, tierLevel, region }) {
  var subtotal = money.sum(items, lineTotal)
  var discountFromCoupon = couponDiscount(coupon, items)
  var discount = discountFromCoupon + tierDiscount(subtotal - discountFromCoupon, tierLevel)
  var discountedSubtotal = subtotal - discount
  var shipping = shippingCost(items, region, discountedSubtotal)
  var tax = taxFor(discountedSubtotal, region)
  return { subtotal: subtotal, discount: discount, shipping: shipping, tax: tax, total: discountedSubtotal + shipping + tax }
}

module.exports = { TAX_PERCENT_BY_REGION: TAX_PERCENT_BY_REGION, FREE_SHIPPING_FROM: FREE_SHIPPING_FROM, lineTotal: lineTotal, taxFor: taxFor, taxPercentFor: taxPercentFor, shippingCost: shippingCost, couponDiscount: couponDiscount, tierDiscount: tierDiscount, priceItems: priceItems }
