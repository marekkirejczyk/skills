var db = require('./db')

// validates coupon, returns error string or null
function check(code, sub) {
  var c = db.getCoupon(code)
  if (!c) return 'bad coupon'
  if (sub < c.min) return 'min spend not reached'
  return null
}

// calculates coupon discount
// items need price, qty and cat
function couponAmt(code, items) {
  var c = db.getCoupon(code)
  if (!c) return 0
  var s = 0
  for (var i = 0; i < items.length; i++) s += items[i].price * items[i].qty
  if (s < c.min) return 0
  if (c.t == 'f') {
    return Math.min(c.v, s)
  }
  var base = 0
  for (var j = 0; j < items.length; j++) {
    if (!c.cat || items[j].cat == c.cat) base += items[j].price * items[j].qty
  }
  return Math.round(base * c.v / 100)
}

module.exports = { check: check, couponAmt: couponAmt }
