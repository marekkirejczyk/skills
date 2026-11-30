// loyalty points
// 1 point per euro, gold gets double
function award(cust, total) {
  var p = Math.floor(total / 100)
  if (cust.lvl == 2) p = p * 2
  cust.pts += p
  return p
}

function revoke(cust, p) {
  if (!cust) return
  cust.pts -= p
  if (cust.pts < 0) cust.pts = 0
}

module.exports = { award: award, revoke: revoke }
