var db = require('./db')

// Coupon records keep the keys of data/coupons.json: t is 'f' for a fixed amount
// off or 'p' for a percentage off, v is that amount in cents or that percentage,
// min is the minimum subtotal in cents, and cat limits a percentage coupon to one
// product category.

function couponError(code, subtotal) {
  var coupon = db.findCoupon(code)
  if (!coupon) return 'bad coupon'
  if (subtotal < coupon.min) return 'min spend not reached'
  return null
}

// items need price, qty and category
function couponDiscount(code, items) {
  var coupon = db.findCoupon(code)
  if (!coupon) return 0
  var subtotal = 0
  for (var i = 0; i < items.length; i++) subtotal += items[i].price * items[i].qty
  if (subtotal < coupon.min) return 0
  if (coupon.t == 'f') {
    return Math.min(coupon.v, subtotal)
  }
  var eligibleSubtotal = 0
  for (var j = 0; j < items.length; j++) {
    if (!coupon.cat || items[j].category == coupon.cat) eligibleSubtotal += items[j].price * items[j].qty
  }
  return Math.round(eligibleSubtotal * coupon.v / 100)
}

module.exports = { couponError: couponError, couponDiscount: couponDiscount }
