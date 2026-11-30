// database layer
// TODO: move to postgres (2019)
var fs = require('fs')
var path = require('path')

var DIR = path.join(__dirname, '..', 'data')

var DB = {
  prods: [],
  cps: {},
  custs: [],
  carts: {},
  ords: [],
  n: 1,
  n2: 1000
}

function load() {
  DB.prods = JSON.parse(fs.readFileSync(path.join(DIR, 'products.json'), 'utf8'))
  DB.cps = JSON.parse(fs.readFileSync(path.join(DIR, 'coupons.json'), 'utf8'))
  DB.custs = JSON.parse(fs.readFileSync(path.join(DIR, 'customers.json'), 'utf8'))
  DB.carts = {}
  DB.ords = []
  DB.n = 1
  DB.n2 = 1000
}

// get product
function gp(sku) {
  for (var i = 0; i < DB.prods.length; i++) {
    if (DB.prods[i].sku == sku) return DB.prods[i]
  }
  return null
}

// get customer
function gc(id) {
  for (var i = 0; i < DB.custs.length; i++) {
    if (DB.custs[i].id == id) return DB.custs[i]
  }
  return undefined
}

function getCoupon(code) {
  if (!code) return null
  var c = DB.cps[code.toUpperCase()]
  if (!c) return null
  return c
}

// returns the order
function findOrder(id) {
  var o = DB.ords.filter(function (x) { return x.id == id })
  if (o.length == 0) return null
  return o[0]
}

function nextId() {
  return 'k' + (DB.n++)
}

function nextOrderId() {
  return 'O' + (DB.n2++)
}

load()

module.exports = { DB: DB, load: load, gp: gp, gc: gc, getCoupon: getCoupon, findOrder: findOrder, nextId: nextId, nextOrderId: nextOrderId }
