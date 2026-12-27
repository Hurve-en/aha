# Place data

`places.json` holds 60 places in Cebu, researched on 2026-12-27.

## Prices

`price_pesos` is a typical spend for one person at one place, in whole pesos, so prices can be added up across stops. `0` is free. `null` is unknown, never 0.

- Where a source gives a range, it is the top price, so nobody is told a place fits their price when it might not.
- Service charges are included when the source gives the rate. Parking, optional extras and drinks at restaurants are not, unless `price_note` says so.
- Ferry and boat fares are not included. `price_note` names them.
- If a price depends on the size of the group, it is `null`.

`price_level` always follows from `price_pesos`:

| `price_level` | `price_pesos` |
|---|---|
| 1 | 0 to 199 |
| 2 | 200 to 499 |
| 3 | 500 to 999 |
| 4 | 1,000 or more |
| `null` | No usable price found. Show it as "price unknown", not as cheap |

What counts as one visit:

- Restaurant: one main and rice, or a fair share of a group order
- Cafe: one drink, plus one dish if it serves meals
- Games: one game, plus required rental
- Karting: one 8-lap session
- Beach or attraction: the basic entrance ticket, plus any fee everyone must pay there
- Mall: walking in, which is free. Food, shops and activities cost extra

`price_checked_on` is when the source saw or checked the price in `price_pesos`, not when we copied it. If the source gives only a month, we use the 1st, or the article's own date in that month.

## Where the data comes from

- **OpenStreetMap data:** © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The app and website must show this credit. We treat all of these as covered by that licence:
  - place names, positions and `osm_id` in `places.json`
  - area names and points in `areas.json`
  - port positions in `crossings.json`
  - all of `travel-times.csv` and `place-travel-times.csv`, because the times are calculated on OpenStreetMap roads
- **Ferry and boat times:** each crossing in `crossings.json` names its `source`. Hagnaya to Santa Fe and Angasil to Santa Rosa come from OpenStreetMap. Danao to Consuelo and Pilar to Jagutapay come from Pamasahe.com listings. Maya to Malapascua and Bancogon to Sumilon are our pick inside the range a Suroy.ph guide gives. Waiting time is not included.
- **Places without an `osm_id`:** Commonly Uncommon, Atelier Matcha, the three Timezone branches, the two SM Bowling centers, SM Skating and The Cebu Lighthouse use the OpenStreetMap position of their building or mall. Ngohiong Express, Kalipay!, Talisay Litson Food Park, Kokeek's, Esmen and Sugbo Mercado use the position given in their Suroy.ph source. Cyria's Kandingan and Kumedor use the position on their Michelin Guide page.
- **Prices and proof of operation:** the pages in each place's `sources`.
- Nothing is copied from Google Maps, and Google ratings are never stored.

## Adding a place

1. Open a source from the last 12 months that shows the place operates. A map entry is not proof.
2. Find it in OpenStreetMap and copy its position and id. Use `null` for the id if it isn't there.
3. Find a dated price. If there is none, set `price_pesos`, `price_level` and `price_checked_on` to `null`.
4. Fill in every field, using a new `id` in lowercase with hyphens. `island` is `null` on the mainland.
5. Check that the position falls in the stated city or town.
6. Add business information only, never details of private people.

`category` is one of: `restaurant`, `cafe`, `games`, `karting`, `karaoke`, `beach`, `attraction`, `mall`.

## Weakly confirmed

- **Music One Family KTV:** the only recent proof is visitor reports up to August 2026 on a travel site. Call before relying on it.
- **Punched Coffee:** listed as open in October 2026, but its prices are from April 2025.
- **House of Lechon:** operating, but its prices are from November 2024.
- **Kartzone Cebu:** the track hosted a race in May 2026. The kart rental rates are from April 2025.
- **Basdaku White Beach:** the fees are from May 2025.
- **Talisay Litson Food Park:** ₱500 a kilo in September 2026, but about ₱900 in July. `price_pesos` uses the July price.
- **Acacia Steakhouse:** some of the visitor reports in its second source are about another branch.
- **Temple of Leah:** no official price list, and published hours disagree.
- **Mactan Newtown Beach:** no official price list, and visitors report different fees.
- **Esmen, Marjo's Pochero and Talisay Litson Food Park:** rice is not in `price_pesos`, because no source gives its price.
- **House of Lechon:** the service charge is not in `price_pesos`, because the source doesn't give the rate.
- **Commonly Uncommon:** it serves food, but only coffee prices were found.
- **Cebu Safari:** ₱1,300 is the weekend gate price from June 2025. The park now says tickets start at ₱1,200.
- **Malls:** no source states that entry is free. We treat that as common knowledge, and `price_checked_on` is the date of the latest news source.
- **Kota Beach:** the `osm_id` is the resort beside the public beach.
- **The Matcha Tokyo:** operating, but its prices are from December 2024.
- **Esmen:** the price is from "early 2026" with no month, so its date is set to 2026-01-01.
- **Sugbo Mercado:** moved in 2026. OpenStreetMap still shows the old lot, so its `osm_id` is `null`.
- **Smooth Cafe:** its official site and visitor reports are current, but no prices were found.
- **SM Skating:** reopened in April 2026. The only price found is from June 2024.
- **Parola Seaview, Naga:** proof is one travel page that cites delivery reviews up to October 2026.
- **Sumilon Sandbar:** no `price_pesos`, because the required ₱1,500 boat is shared by the group. Sanctuary fees are changing and the sandbar closes on some Wednesdays. The boat takes 15 to 30 minutes, and we use 20. Ask before going.
- **Fort San Pedro:** sources give ₱30 and ₱50. Both are level 1.
- **Osmeña Peak:** the entrance is in Dalaguete, but one report puts the summit in Badian.
- **SM Bowling (both):** the ₱50 shoe rental in `price_pesos` was last published in March 2024.
- **Hadsan Beach:** ₱180 is one visitor's report from October 2026. Other sources give ₱100 and ₱150. All are level 1.
- **Danao City Boardwalk:** open to the public, but no source states whether entry is free.

13 of the 60 places have only one publisher as a source. Check these before launch:

- **Suroy.ph only (10):** Ngohiong Express, Sugbo Mercado, Hamakaze Ramen, Parola Seaview, Coffee Bear, Kota Beach, Mactan Newtown Beach, Tingko Beach, Anjo World and Danao City Boardwalk.
- **Official site only (3):** KYRO Café, Timezone Ayala Center Cebu and Timezone Ayala Malls Central Bloc.

Lantaw, Oyster Bay, Cyria's Kandingan and Kumedor have two publishers, but both report the same Michelin selection.
