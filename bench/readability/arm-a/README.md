# shop

backend for the shop. run `npm start` (PORT env, default 3000). tests: `npm test`.

All money is in cents.

## API

- `GET /products` (`?cat=`, `?q=`, `?sort=price|name`)
- `GET /products/:sku`
- `POST /carts` `{customerId, region}` → `{id}`. region is `domestic`, `eu` or `world`
- `POST /carts/:id/items` `{sku, qty}`
- `DELETE /carts/:id/items/:sku`
- `POST /carts/:id/coupon` `{code}`
- `GET /carts/:id` → `{id, items, subtotal, discount, shipping, tax, total}`
- `GET /shipping-quote?cartId=` → `{shipping}`
- `POST /checkout` `{cartId}` → order `{id, subtotal, discount, shipping, tax, total, points}`
- `POST /orders/:id/cancel`
- `GET /orders/:id/invoice` → `{orderId, lines:[{sku,name,qty,unitPrice,lineTotal}], subtotal, discount, shipping, tax, total}`
- `GET /orders.csv`
- `GET /customers/:id` → `{id, name, tier, points}`
- `GET /reports/sales` → `{orders, gross, discounts, shipping, tax, revenue, bySku}`
- `POST /admin/restock` `{sku, qty}`
- `POST /admin/reset` (tests only!!)

## Pricing

see checkout.js. Ask Dave if unsure.
