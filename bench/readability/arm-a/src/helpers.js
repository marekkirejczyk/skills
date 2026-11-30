// misc helpers

// round money
function r(x) {
  return Math.round(x)
}

// format cents to string like 12.34
function fmt(c) {
  var neg = c < 0
  if (neg) c = -c
  var s = String(c % 100)
  if (s.length < 2) s = '0' + s
  return (neg ? '-' : '') + Math.floor(c / 100) + '.' + s
}

function isNum(x) {
  return typeof x == 'number' && !isNaN(x)
}

function isPosInt(x) {
  return isNum(x) && x > 0 && Math.floor(x) == x
}

// region check
function okRegion(rg) {
  return rg == 'domestic' || rg == 'eu' || rg == 'world'
}

function clone(o) {
  return JSON.parse(JSON.stringify(o))
}

function now() {
  return new Date().toISOString()
}

// tier name. 2 is gold, 1 is silver
function tierName(l) {
  if (l == 2) return 'gold'
  if (l == 1) return 'silver'
  return 'basic'
}

function sum(arr, f) {
  var t = 0
  for (var i = 0; i < arr.length; i++) t += f(arr[i])
  return t
}

module.exports = { r: r, fmt: fmt, isNum: isNum, isPosInt: isPosInt, okRegion: okRegion, clone: clone, now: now, tierName: tierName, sum: sum }
