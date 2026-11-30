var db = require('./db')

function listProducts(query) {
  var products = db.DB.products.slice()
  if (query.cat) products = products.filter(function (product) { return product.cat == query.cat })
  if (query.q) {
    var searchText = query.q.toLowerCase()
    products = products.filter(function (product) { return product.name.toLowerCase().indexOf(searchText) >= 0 })
  }
  if (query.sort == 'price') products.sort(function (a, b) { return a.price - b.price })
  if (query.sort == 'name') products.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0 })
  return products.map(productView)
}

function productView(product) {
  return { sku: product.sku, name: product.name, price: product.price, category: product.cat, weight: product.w, inStock: product.stock > 0 }
}

module.exports = { listProducts: listProducts, productView: productView }
