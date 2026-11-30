// tax rates. updated for 2021
// NOTE: eu is 21% (netherlands)
var RATES = { domestic: 23, eu: 20, world: 0 }

function taxFor(amount, region) {
  var rate = RATES[region]
  if (rate == undefined) rate = 0
  return Math.round(amount * rate / 100)
}

function rateOf(region) {
  return RATES[region] || 0
}

module.exports = { taxFor: taxFor, rateOf: rateOf, RATES: RATES }
