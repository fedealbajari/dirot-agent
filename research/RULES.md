# Rule base for rental extraction

Version 2. The agent extracts listings by opening public search pages. The watcher does not open those sites. Every pass follows this rule base.

Before a scan, read the current scan settings from the live board at `https://apartment-board.apps.grok.bot/api/board`, field `scanSettings`. Those settings replace the room counts, maximum rent, neighborhoods, and sources written below. If the board cannot be read, use the defaults in this file and say that the board settings were not read.

Machine-readable copy: `rules.json`.

## R1. Who extracts

The agent opens the search pages and records what each page actually shows. A listing is not added from memory, from an older snapshot, or from a search summary that was not opened in this pass.

## R2. Sources

Open only the sources selected in the board scan settings. A source that is turned off is recorded as `not checked`, not as zero listings. The source name is stored on the card.

## R3. Pages to open

Open the neighborhood pages for Yad Eliyahu, Bitzaron, Tel Haim, and Neve Eliezer / Kfar Shalem.

Madlan: open both the 4-room filtered page and the same neighborhood page with no room filter, then keep 4 and 4.5 room cards.

City-wide pages, such as OnMap Tel Aviv or Homeless Tel Aviv, may also be opened. A failed page is recorded as `not checked`, not as zero listings.

Facebook and other social sources are checked when the page can be opened. If they were not opened, record them as `not checked`.

## R4. Fields to record

Record only fields printed on the opened page: source, neighborhood, street, rooms, price or `price missing`, floor, size, listing URL, page URL, page scope, and check time in Asia/Jerusalem.

Also record ממ״ד, מקלט, מרפסת, מעלית, חניה, and מחסן from the opened listing page. Each feature is `yes` when the page says it is present, `no` when the page says it is absent, and `unknown` when the page does not say. A missing mention is `unknown`, not `no`.

On Yad2, "מה יש בנכס" is a checklist. A dark item is present and a gray item is absent. The listing fields `חניות` and balcony count are also page statements. On Madlan, record a feature from "יתרונות הנכס", the description, or a stated size such as `מרפסת 12 מ״ר`. Do not treat the repeated "מפרט מלא" catalog as proof that a feature is present.

## R5. Rooms and price

Keep only the room counts selected in the board scan settings. The default is 4 or 4.5.

There is no minimum rent. The price ceiling is the maximum rent in the board scan settings. The default is 12,500 ILS.

If the price is missing, keep the card and mark it `price missing`. Do not invent a price.

If a price is present and above 12,500, drop the card.

## R6. Neighborhood pages and city pages

On a neighborhood search page, keep every card the page shows, including a similar listing from another neighborhood.

On a city-wide page, keep a card only when its own neighborhood is selected in the board scan settings. The default allowlist is Yad Eliyahu, Bitzaron and Ramat Israel, Tel Haim, Neve Eliezer, Kfar Shalem, Neve Barbur, and Neve Chen.

## R7. Projects

Keep a project card when it is in an allowed neighborhood and its starting price is present and at most 12,500. Mark it as a project. A project outside the allowlist is dropped, even if it appeared on a neighborhood page.

## R8. Identity and duplicates

Use the site listing id when the page shows one. Otherwise the identity is source, neighborhood, street, rooms, floor, and size. Price is not part of the identity.

If the same apartment appears on two sources, keep both rows and mark them as the same apartment. Merge only when neighborhood, street, rooms, floor, and size all match.

## R9. Incomplete page

If a page states a listing count and the extract shows fewer cards, record the stated count, the cards read, and the cards kept. Do not invent missing cards. Do not mark a listing removed only because an incomplete extract omitted it.

## R10. Output

Sort kept cards by price, with `price missing` last, then neighborhood, street, and floor.

Each pass report includes check time, pages opened, pages not checked, kept count, dropped count with the rule id, and stated counts versus cards read.

## R11. Price note

Compare a known asking rent with 8,500 ILS, the signed 4-room average for Yad Eliyahu. This note does not keep or drop a listing.
