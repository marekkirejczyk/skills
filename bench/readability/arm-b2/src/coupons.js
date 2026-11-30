var db = require('./db')

function couponError(code, subtotal) {
  var coupon = db.findCoupon(code)
  if (!coupon) return 'bad coupon'
  if (subtotal < coupon.min) return 'min spend not reached'
  return null
}

module.exports = { couponError: couponError }
