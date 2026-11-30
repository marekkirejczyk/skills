function isNumber(value) {
  return typeof value == 'number' && !isNaN(value)
}

function isPositiveInteger(value) {
  return isNumber(value) && value > 0 && Math.floor(value) == value
}

function isKnownRegion(region) {
  return region == 'domestic' || region == 'eu' || region == 'world'
}

module.exports = { isNumber: isNumber, isPositiveInteger: isPositiveInteger, isKnownRegion: isKnownRegion }
