// rates as of 2021
var PERCENT_BY_REGION = { domestic: 23, eu: 20, world: 0 }

function taxFor(amount, region) {
  var percent = PERCENT_BY_REGION[region]
  if (percent == undefined) percent = 0
  return Math.round(amount * percent / 100)
}

function percentFor(region) {
  return PERCENT_BY_REGION[region] || 0
}

module.exports = { taxFor: taxFor, percentFor: percentFor, PERCENT_BY_REGION: PERCENT_BY_REGION }
