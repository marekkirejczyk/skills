# Skill report: arm b2

23 turns, 5 min, $9.44.

I've applied both decisions and finished the round. There is now one `src/pricing.js` and one money formatter. All 254 active tests pass, plus the one bug test that stays skipped. This round's work is 5 more commits on `readable`, still local only.

## `dont-repeat-yourself`, your decisions

**1. Pricing.** `src/pricing.js` now holds all the pricing rules: coupon discount, tier discount, shipping, tax and the total. The cart, the order at checkout, the invoice, the sales report and the shipping quote all use it. That removes four inline copies, the shipping-quote copy and `coupons.couponDiscount`.
- **Tests first:** `pricing.test.js` has 28 examples taken from every former call site. The tests for the cart, checkout, invoice, report and routes pass without a single edit.
- **Helpers moved (separate commit):** `shipping.js` and `tax.js` were pricing rules, so they moved into `pricing.js` with their tests and the two files are gone.
- **Sweep (separate commit):** the shipping quote still repeated the 10000 free-shipping threshold, and cart, invoice and the report each computed `price * qty` themselves. Both now come from `pricing.js`.

**2. Money formatting.** There is one `money.formatCents`, built on `toFixed(2)`, and the CSV export uses it. Its copy and the copy's tests are gone. A new test checks the approved behaviour for a fraction of a cent, and it failed before the change.

**Callers whose behaviour changed:** only on data the API never accepts, so no response changes today.
- Invoices now follow the cart's rules: a coupon type other than `'f'` counts as a percentage, an empty coupon category is ignored, and an unknown region gets world shipping and no tax. Before, the invoice gave NaN.
- An invoice amount with a fraction of a cent now reads `1.50` instead of `1.50.400000000000006`.

## `self-documented-code`, over what changed
- **Renamed 3 names:** the tax rates became `TAX_PERCENT_BY_REGION` and `taxPercentFor`, since they now sit next to shipping and discounts. Inside `priceItems`, one local renamed after it hid the moved `shippingCost` function and broke tests; caught and fixed before committing.
- **Comments:** deleted the "pricing is repeated in four places" note, which is no longer true. Moved the note explaining the coupon keys into `pricing.js`, where those keys are read. The SHOP-212, 2020-incident and stored-tier comments are still accurate and stay.
- **No glossary or word list:** the project has none to update.
- **README:** the "Pricing" pointer now says `pricing.js`. The API text is unchanged.

## Checks
- **Tests:** 238 before this round, 255 after, all green; each test also passes when run alone. Suite CPU is about 1.1 s and elapsed about 0.58 s, both unchanged from the end of the last round. Every test category is still within budget; the slowest test is about 29 ms.
- **API contract:** the original 22 tests from v0.3.1 failed 19 of 22 on one run, then passed all 22 on five reruns in a row. Run on their own, the cart tests also passed. My best guess is the old tests' fixed 800 ms wait for the server to start, with the machine still busy from the run before; I haven't proven that. My route tests don't use that wait and passed throughout.

## Still left
- **Unchanged from my last report:** the bugs found (non-text coupon code reported as "bad json", 500 on a repeated `?q=`, EU tax 20% vs the deleted 21% note, heavy-item surcharge never applies) and the stored data keys.
- **Pricing constants still unnamed:** tier levels 2/1, the 499/999/1999 base shipping, the 200 surcharge and the 5 kg limit. They now appear only in `pricing.js`, so naming them is a small follow-up; I didn't, because the round's renaming covered only the names this change touched.
- **Unused exports:** `taxPercentFor` and `TAX_PERCENT_BY_REGION` still have no callers.
