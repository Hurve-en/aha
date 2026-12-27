# Place data

`places.json` holds the first 20 places, researched on 2026-12-27 to test the top 3.

## Price levels

Typical spend per person in pesos for one visit, without travel or ferry fares.

| Level | Per person |
|---|---|
| 1 | Free to ₱199 |
| 2 | ₱200 to ₱499 |
| 3 | ₱500 to ₱999 |
| 4 | ₱1,000 or more |
| `null` | No usable price found. Show it as "price unknown", not as cheap |

What counts as one visit:

- Restaurant: one main and rice, or a fair share of a group order
- Cafe: one drink, plus one dish if it serves meals
- Games: one game, plus required rental
- Karting: one 8-lap session
- Beach or attraction: the basic entrance ticket

`price_checked_on` is when the source saw or checked the price, not when we copied it. If the source gives only a month, we use the 1st, or the article's own date in that month.

## Where the data comes from

- **Coordinates and `osm_id`:** © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The app and website must show this credit.
- **Places without an `osm_id`:** Commonly Uncommon, Timezone and SM Bowling use the OpenStreetMap position of their building. Ngohiong Express, Kalipay! and Talisay Litson Food Park use the position given in their Suroy.ph source.
- **Prices and proof of operation:** the pages in each place's `sources`.
- Nothing is copied from Google Maps, and Google ratings are never stored.

## Adding a place

1. Open a source from the last 12 months that shows the place operates. A map entry is not proof.
2. Find it in OpenStreetMap and copy its position and id. Use `null` for the id if it isn't there.
3. Find a dated price. If there is none, set `price_level` and `price_checked_on` to `null`.
4. Fill in every field, using a new `id` in lowercase with hyphens. `island` is `null` on the mainland.
5. Check that the position falls in the stated city or town.
6. Add business information only, never details of private people.

`category` is one of: `restaurant`, `cafe`, `games`, `karting`, `karaoke`, `beach`, `attraction`.

## Weakly confirmed

- **Music One Family KTV:** the only recent proof is visitor reports up to August 2026 on a travel site. Call before relying on it.
- **Punched Coffee:** listed as open in October 2026, but its prices are from April 2025.
- **House of Lechon:** operating, but its prices are from November 2024.
- **Kartzone Cebu:** the track hosted a race in May 2026. The kart rental rates are from April 2025.
- **Basdaku White Beach:** the fees are from visitor reports up to May 2025.
- **Temple of Leah:** no official price list, and published hours disagree.
- **Mactan Newtown Beach:** no official price list, and visitors report different fees.
- **Kota Beach:** the `osm_id` is the resort beside the public beach.

15 of the 20 places use Suroy.ph, a Cebu travel site, and 14 of those have no other publisher as a source. Check those against a second source before launch.
