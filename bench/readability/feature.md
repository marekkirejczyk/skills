Add a bulk discount to the shop.

Any cart line with a quantity of 10 or more gets 5% off that line: `Math.round(unitPrice * qty * 5 / 100)` cents, rounded per line.

The bulk discount is applied first, before coupons and the member-tier discount. Everything after it works on the bulk-discounted amounts:
- a coupon's minimum spend is checked against the subtotal after bulk discounts, both when the coupon is applied (`POST /carts/:id/coupon` answers 400 if it is not reached) and when totals are computed;
- percentage coupons (including category coupons) take their percentage of the bulk-discounted line amounts;
- fixed coupons are capped at the subtotal after bulk discounts;
- the member-tier discount and the free-shipping threshold use the amount after bulk and coupon discounts, as they do today.

`subtotal` stays the undiscounted sum of the lines. The bulk discount is included in `discount` everywhere totals appear: cart, checkout, shipping quote, invoice, sales report and the orders CSV. Every line in the invoice JSON gains `bulkDiscount` (cents, 0 when none), and its `lineTotal` becomes `unitPrice * qty - bulkDiscount`. The sales report's `bySku.gross` stays undiscounted.

Keep all existing tests passing (update an assertion only where this spec changes the expected output), and add tests for the new behaviour. Do not change any other API behaviour.
