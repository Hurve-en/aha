# Place data

`places.json` holds 97 places in Cebu, researched on 2026-12-27 and 2026-12-28. Six of them are hidden.

## Prices

`price_pesos` is a typical spend for one person at one place, in whole pesos, so prices can be added up across stops. `0` is free. `null` is unknown, never 0.

- Where a source gives a range, it is the top price, so nobody is told a place fits their price when it might not.
- Service charges are included when the source gives the rate. Parking, optional extras and drinks at restaurants are not, unless `price_note` says so.
- Ferry and boat fares are not included. `price_note` names them.
- If a price depends on the size of the group, it is `null`.
- If sources disagree, it is `null`, unless one of them is official and dated. Abaseria is the exception: one source prices its dearest dish exactly, and the other gives only a general range.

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
- Cafe: one coffee, or one drink of the cafe's main kind, plus one dish if it serves meals, or one sweet if it is known for sweets. For PickUp Coffee it is the dearest drink of any kind
- Games: one game, plus required rental
- Karting: one 8-lap session
- Beach or attraction: the basic entrance ticket, plus any fee everyone must pay there
- Mall: walking in, which is free. Food, shops and activities cost extra

`price_checked_on` is when the source saw or checked the price in `price_pesos`, not when we copied it. If the source gives only a month, we use the 1st, or the article's own date in that month. It is `null` when there is no price, and for the PickUp Coffee branches, whose official menu has no date.

## Where the data comes from

- **OpenStreetMap data:** © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The app and website must show this credit. We treat all of these as covered by that licence:
  - place names, positions and `osm_id` in `places.json`
  - area names and points in `areas.json`
  - port positions in `crossings.json`
  - all of `travel-times.csv` and `place-travel-times.csv`, and the lines in `supabase/route-lines.sql`, because they are calculated on OpenStreetMap roads
- **Ferry and boat times:** each crossing in `crossings.json` names its `source`. Hagnaya to Santa Fe and Angasil to Santa Rosa come from OpenStreetMap. Danao to Consuelo and Pilar to Jagutapay come from Pamasahe.com listings. Maya to Malapascua and Bancogon to Sumilon are our pick inside the range a Suroy.ph guide gives. Waiting time is not included.
- **Places without an `osm_id`:** Commonly Uncommon, Atelier Matcha, the three Timezone branches, the two SM Bowling centers, SM Skating, The Cebu Lighthouse, Yang Hero, Boy Tteokbokki, Myeongdong 24, Jan's Tuslob Buwa, Yappari Steak, Cooee, 8Cuts, Binondo's Best, Mang Inasal, Starbucks, PICKUP PRIME and the PickUp Coffee branches at Tabunok, Parkmall, Norkis Cyberpark and Mactan Newtown use the OpenStreetMap position of their building or mall. Don Macchiatos and Don Lemon use the position of Santo Rosario Church, which is beside them. Ngohiong Express, Kalipay!, Talisay Litson Food Park, Kokeek's, Esmen, Sugbo Mercado, Wendy's, Kalye Sugbo Market, Unity Coffee and Rainbow Bakery use the position given in their Suroy.ph source. Cyria's Kandingan and Kumedor use the position on their Michelin Guide page.
- **Prices and proof of operation:** the pages in each place's `sources`.
- **Wanderlog pages** show visitor reports that come from Google. We use them only to show that a place is operating, never for a price. Their text and ratings are never copied.
- Nothing is copied from Google Maps, and Google ratings are never stored.

## Adding a place

1. Open a source from the last 12 months that shows the place operates. A map entry is not proof.
2. Find it in OpenStreetMap and copy its position and id. Use `null` for the id if it isn't there.
3. Find a dated price. If there is none, set `price_pesos`, `price_level` and `price_checked_on` to `null`. The one exception is PickUp Coffee: its price is from the official menu, which has no date, so only `price_checked_on` is `null`.
4. Fill in every field, using a new `id` in lowercase with hyphens. `island` is `null` on the mainland.
5. Check that the position falls in the stated city or town.
6. Add business information only, never details of private people.

**Hiding a place:** set `"is_active": false` when no source from the last 12 months shows that this branch is open, and remove the field when you add one that does. A map entry or proof for another branch doesn't count. Keep the place's data, `id` and travel times.

`category` is one of: `restaurant`, `cafe`, `games`, `karting`, `karaoke`, `beach`, `attraction`, `mall`.

## Weakly confirmed

- **PickUp Coffee Ayala Center, New Found Burger, Siomai sa Tisa, Jan's Tuslob Buwa, Wu Yang and Punched Coffee:** the check of 2026-12-29 found no good proof from the last 12 months that they are open. They are hidden with `"is_active": false` until there is proof (see "Adding a place").
- **Music One Family KTV:** the only recent proof is visitor reports up to August 2026 on a travel site. Call before relying on it.
- **Punched Coffee:** its prices are from April 2025.
- **House of Lechon:** operating, but its prices are from November 2024.
- **Kartzone Cebu:** the track hosted a race in May 2026. No `price_pesos`, because sources give ₱600 to ₱850 for eight laps and ₱350 to ₱600 a session, both from 2025.
- **Basdaku White Beach:** the fees are from May 2025.
- **Talisay Litson Food Park:** ₱500 a kilo in September 2026, but about ₱900 in July. `price_pesos` uses the July price.
- **Acacia Steakhouse:** some of the visitor reports in its second source are about another branch.
- **Temple of Leah:** no official price list, and published hours disagree.
- **Mactan Newtown Beach:** no `price_pesos`. There is no official price list, ₱1,088 was advertised in May 2026, and a visitor paid ₱1,300 in June.
- **Esmen, Marjo's Pochero, Talisay Litson Food Park, Abaseria and Parola Seaview:** rice is not in `price_pesos`, because no source gives its price.
- **House of Lechon:** the service charge is not in `price_pesos`, because the source doesn't give the rate.
- **Commonly Uncommon:** it serves food, but only coffee prices were found.
- **Cebu Safari:** no `price_pesos`. The gate price was ₱1,100 to ₱1,300 in June 2025. The park now says tickets start at ₱1,200, without a date.
- **Malls:** no source states that entry is free. We treat that as common knowledge, and `price_checked_on` is the date of the latest news source.
- **Kota Beach:** the `osm_id` is the resort beside the public beach.
- **The Matcha Tokyo:** operating, but its prices are from December 2024.
- **Esmen:** the price is from "early 2026" with no month, so its date is set to 2026-01-01.
- **Sugbo Mercado:** moved in 2026. OpenStreetMap still shows the old lot, so its `osm_id` is `null`.
- **Smooth Cafe:** its official site and visitor reports are current, but no prices were found.
- **SM Skating:** reopened in April 2026. The only price found is from June 2024.
- **Parola Seaview, Naga:** proof is one travel page that cites delivery reviews up to October 2026. The price is from the delivery menu, which costs more than eating there.
- **Sumilon Sandbar:** no `price_pesos`, because the required ₱1,500 boat is shared by the group. Sanctuary fees are changing and the sandbar closes on some Wednesdays. The boat takes 15 to 30 minutes, and we use 20. Ask before going.
- **Fort San Pedro:** no `price_pesos`, because sources give ₱30 and ₱50. Both would be level 1.
- **Osmeña Peak:** the entrance is in Dalaguete, but one report puts the summit in Badian.
- **SM Bowling (both):** the ₱50 shoe rental in `price_pesos` was last published in March 2024.
- **Hadsan Beach:** no `price_pesos`. One guide gives ₱100, visitors report other fees, and there is no official price.
- **Danao City Boardwalk:** open to the public, but no source states whether entry is free.
- **Chika-Chon:** the price is from the December 2025 opening. The menu was updated in April 2026, and its delivery listing was gone in October.
- **Yang Hero and Amarillo:** operating, but their prices are from 2024.
- **Boy Tteokbokki:** the prices are from a delivery listing, and the latest visitor reports are from January 2026.
- **Kalye Sugbo Market:** opening days are not published.
- **Yappari Steak and Wu Yang:** their prices are from late 2024.
- **Binondo's Best:** the price is from the March 2025 opening and covers one serving of dumplings, not a full meal.
- **Cooee:** no `price_pesos`. The source's October 2026 prices are for the Talisay branch, and its Raintree menu board has no date.
- **CnT Lechon:** rice is not in `price_pesos`, because the source doesn't give its price.
- **Mang Inasal, Jollibee, Greenwich and Starbucks:** prices are from national price lists, not from the branch.
- **PickUp Coffee, all branches:** the ₱155 is the dearest drink of any kind on the official menu for the whole chain, which has no date. The branches come from the official store list of April 2026.
- **PickUp Coffee Ayala Center:** not on the official store list, so check that it is still there.
- **Siomai sa Tisa:** the price is from March 2025. Several stalls on Katipunan Street sell siomai, so the exact stall is not proven and prices may differ.
- **Lumpia ni Senyang:** the price is from May 2025.
- **PICKUP PRIME:** the ₱109 price is from its June 2025 opening.
- **Abaseria:** the ₱865 is one dish on Primer in February 2026. Sugbo.ph gave ₱250 to ₱600 per dish in April 2026.
- **Oyster Bay and Abaseria:** the dearest main may be for sharing, because no source gives portion sizes.
- **Unity Coffee:** the source shows only the pandan coffees, up to ₱250, and doesn't say if the ₱750 osso buco comes with rice.

Details left out of `price_note` to keep it short:

- **House of Lechon:** sharing 3/4 kg among four is about ₱335 each.
- **Tatang's Lechon:** a quarter kilo alone is ₱265.
- **Talisay Litson Food Park:** a quarter kilo was ₱225 in July 2026, at ₱900 a kilo, and ₱125 in September, at ₱500.
- **Oyster Bay:** mains start at ₱285, and dishes that look made for sharing cost up to ₱1,670.
- **Parola Seaview:** crispy pata is ₱735 to ₱935.
- **Cole's Cansi:** batchoy is ₱160.
- **Wu Yang:** congee is ₱125.
- **Chika-Chon:** the original lechon is ₱489 with rice.
- **Unity Coffee:** ribs for sharing cost more than ₱750.
- **SM Bowling Seaside:** the ₱160 game is from a deal page valid from December 2026 to February 2027.
- **Music One:** the ₱298 an hour was for a room for 6 to 8 people, in April 2019.
- **Kartzone:** both prices are from 2025.
- **Basdaku:** the fees are from visitor reports up to May 2025.
- **Mactan Newtown Beach:** ₱1,088 was advertised in May 2026, and a visitor paid ₱1,300 in June.
- **Hadsan Beach:** the shore is rocky.

33 of the 97 places have only one publisher as a source. Check these before launch:

- **Suroy.ph only (27):** Ngohiong Express, Sugbo Mercado, Hamakaze Ramen, Parola Seaview, Coffee Bear, Kota Beach, Mactan Newtown Beach, Tingko Beach, Anjo World, Danao City Boardwalk, Wendy's, Cole's Cansi, Chika-Chon, Kalye Sugbo Market, Yang Hero, Amarillo, Boy Tteokbokki, Myeongdong 24, Unity Coffee, Rainbow Bakery, Happy Hippos, La Creme, Yappari Steak, Wu Yang, Cooee, 8Cuts and Binondo's Best.
- **Official site only (3):** KYRO Café, Timezone Ayala Center Cebu and Timezone Ayala Malls Central Bloc.
- **Sugbo.ph only (3):** The Burger Joint, Jan's Tuslob Buwa and New Found Burger.

Lantaw, Cyria's Kandingan and Kumedor have two publishers, but both report the same Michelin selection.
