// more utils (helpers.js was getting too big)

function money(cents) {
  return (cents / 100).toFixed(2)
}

function roundIt(n) {
  return Math.round(n)
}

function validRegion(region) {
  return ['domestic', 'eu', 'world'].indexOf(region) >= 0
}

// percent of
function pct(amount, p) {
  return Math.round(amount * p / 100)
}

function csvEscape(v) {
  v = String(v)
  if (v.indexOf(',') >= 0 || v.indexOf('"') >= 0) return '"' + v.replace(/"/g, '""') + '"'
  return v
}

function sleep(ms) {
  return new Promise(function (res) { setTimeout(res, ms) })
}

module.exports = { money: money, roundIt: roundIt, validRegion: validRegion, pct: pct, csvEscape: csvEscape, sleep: sleep }
