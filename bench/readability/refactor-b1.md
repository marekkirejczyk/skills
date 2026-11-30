# Skill report: arm b1

81 turns, 24 min, $7.31.

I ran all three skills on the whole repository over three rounds, committing to the `readable` branch (19 commits, nothing pushed). The third round found nothing more to change, so the run stopped. All 237 active tests pass, plus one skipped on purpose. The original 22 tests from v0.3.1, run unchanged against the final code, also pass, so the HTTP API in `README.md` behaves exactly as before. The project has no lint, format or type-check commands, so tests were the only check between skills.

## Round 1

**`refactor-tests`**
- The old tests each started a server and slept: 800 ms at startup and 200 ms before every test. Route tests now start the app inside the test process, one test per status code, comparing whole response bodies.
- Every module now has its own test file with each case covered, and the clock can be passed in so tests can fix the time.
- Before I removed an old test, I broke the behaviour it checked and confirmed a new test fails.
- Every test also passes when run alone. Node 22's runner can't shuffle test order, so that was the substitute check.

| | Before | After |
|---|---|---|
| Tests | 22 | 237 + 1 skipped |
| Suite elapsed | 3.38 s | ~0.57 s |
| Suite CPU | 1.27 s | ~1.0 s (−20%) |
| Route test average | 393 ms (all 22 over the 100 ms budget) | 6.4 ms (none over) |
| Slowest test | 1168 ms | 29 ms |

All 51 route tests and the 186 unit tests (pure functions, services, store lookups) are within budget. Each layer's test files run in one process (`test/unit.js`, `test/routes.js`), which changes the `npm test` command. One process per file had cost 2.3 s of CPU.

**`dont-repeat-yourself`**: four clusters extracted.
- Removed two `Math.round` pass-through wrappers.
- Deleted `utils2.validRegion`, an unused copy of `okRegion`.
- Five routes now share one "read the JSON body or answer 400 bad json" (`withJsonBody`).
- The `cartWith` test helper is shared instead of copied.

**`self-documented-code`**: about 150 names changed. For example:
- `gp`/`gc` → `findProduct`/`findCustomer`
- `calc` → `priceCart`
- `doCheckout` → `placeOrder`, and `checkout.js` → `orders.js`
- `cust`/`rg`/`cpn` → `customerId`/`region`/`couponCode`
- one-letter locals such as `d1`, `cd`, `tp` → `couponDiscount`, `tierDiscount`

Comments: 34 deleted, 6 rewritten, 2 kept, 1 added (what the stored coupon keys mean). The project has no glossary or word list.

## Round 2
- **`refactor-tests`:** split the catch-all files `helpers.js`, `utils2.js` and `mgr.js` into modules by subject: `money`, `validation`, `clock`, `customers`, `catalog` and `csv-export`, each with its own tests. Deleted `clone` and `sleep`, which nothing called.
- **`dont-repeat-yourself` and `self-documented-code`:** nothing new to change.

## Questions for you
I left these as they are, because the duplication skill sends anything involving money to you, even when the copies match.

1. **Should the pricing rules have one implementation?** The rules are the coupon discount, tier discount, shipping, tax and total. Full copies are in `src/cart.js` (`priceCart`), `src/orders.js` (`placeOrder`), `src/invoice.js` (`buildInvoice`), `src/reports.js` (`salesReport`), and partly in the shipping quote in `src/app.js`. The copies differ only on data the API never accepts:
   - `invoice.js` treats any coupon type other than `'p'` as fixed; the others treat anything other than `'f'` as a percentage.
   - `invoice.js` checks for an empty coupon category with `== undefined`; the others use `!cat`.
   - `invoice.js` gives NaN for an unknown region; the others charge world shipping and zero tax.

   I recommend one `src/pricing.js` that follows `cart.js` and the existing shipping and tax modules. No reachable caller would change. The invoice and the sales report would still recalculate from order items, as SHOP-212 and the 2020 incident require.
2. **Should money formatting have one implementation?** `money.formatCents` (used by the invoice text) and `csv-export.formatCents` (used by the CSV) give the same result for whole cents and differ only for fractions of a cent. I recommend keeping one, built on `toFixed(2)`.

## Bugs found, tested as they behave today and not fixed
- A coupon code that isn't text returns 400 "bad json" instead of "bad coupon". Any error thrown while handling a request body is reported that way. A skipped test holds the correct behaviour.
- `GET /products?q=a&q=b` returns 500.
- `tax.js` had a comment saying the EU rate is 21% (Netherlands), but the code uses 20%. I deleted the comment; someone needs to confirm which is right.
- `shipping.js` said shipping is free over 50 EUR, but the code makes it free from 100.00. I deleted that comment too.
- The heavy-item shipping surcharge can never apply with the current catalogue: every product over 5 kg costs more than the free-shipping threshold.

## Still reads badly, and why it was left
- **Stored data keys** (`cat`, `w`, `lvl`, `pts`, `t`, `v`, `min`): these are in `data/*.json`, so renaming them means migrating the data.
- **Pricing constants** (tier levels 2/1, the 10000 threshold, 499/999/1999, 23/20): they repeat across the pricing copies and are best named once question 1 is settled.
- **Names in the HTTP API** (`qty`, `?cat=`, error strings): the API in `README.md` is a fixed contract.
- **Unused exports in `tax.js`** (`percentFor`, `PERCENT_BY_REGION`): no duplicate cluster or catch-all split covered them.
- **README gaps:** it doesn't list `GET /reports/top`, or the `freeFrom` and `missing` fields of the shipping quote.
