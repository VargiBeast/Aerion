# AERION

A static, local-first flight search PWA. Flight prices come from [WhenToFly](https://whentofly.io/integrators). No login, API key, database or package installation is needed to run the app. The GitHub repository and published Pages site are public. Favorites, searches, ages and observations stay in the browser. The fare service receives route, dates, passenger counts by age band, cabin and supported search constraints. Opening a booking link shares the visit with the provider and its partners.

## Publish once

1. In [Settings → Pages](https://github.com/VargiBeast/Aerion/settings/pages), select **Deploy from a branch**, **main**, **/(root)** and Save. GitHub publishes using its built-in Pages job. The repository workflow checks the build separately.
2. If using **GitHub Actions** as the Pages source instead, run [Publish AERION](https://github.com/VargiBeast/Aerion/actions/workflows/pages.yml) on main. In this mode the repository workflow deploys the tested dist directory. A successful deployment is required before using the address below.
3. Visit [AERION](https://vargibeast.github.io/Aerion/) in Safari. Choose Share → Add to Home Screen → Open as Web App if offered → Add. Open once online.

[QR code for the Pages address](docs/iphone.png)

Accept the in-app update to load a new build. Saved data is local to each browser and origin. Use Settings → Export data and import a trusted backup to move between devices, the preview and Pages. Keep exported files private. Clearing site data removes saved information. The watchlist checks up to three eligible searches when opened online. There is no background server or push delivery.

## Aviation tools

- Radar embeds the public [ADSB.lol](https://adsb.lol/) map on demand. Choose an airport, pan or zoom, and select a reported aircraft. Coverage is incomplete and positions may be delayed. Use for reference only.
- Airport details show local time, distance and [Open-Meteo](https://open-meteo.com/) model weather. The radar and weather services receive the airport coordinates. [ADSBDB](https://www.adsbdb.com/) receives the callsign when you request a reference route. These features need internet access.
- An external Google Flights link can open a search for a route with no matching prices. Confirm all criteria on Google. Calendar exports are tentative journey options. They require explicit time zone offsets for each outbound and return timestamp.
- Manrope is bundled under the SIL Open Font License. The mobile and desktop backgrounds use [clouds](https://images.unsplash.com/photo-1500835556837-99ac94a94552) and [sunset](https://images.unsplash.com/photo-1506012787146-f92b2d7d6d96) from Unsplash.

## Search behavior

- Use Flexible dates → Window or Entire month for broader coverage. A window includes the flight home. The price matrix and date picker use this device's past responses. Price changes compare observations, which can differ in airline or ticket conditions. An empty result is inconclusive.
- Multi-city and open-jaw searches are independent one-way tickets with independent budgets. Check connection time, visas, baggage and transfer protection before purchasing.
- Recommendations weight per-adult fare, combined elapsed duration, stops, preferred airline and local times. Unknown duration, stops and times receive ranking penalties. These internal defaults are never presented as flight facts. Price estimates for parties may exclude infant costs. Filters use only fields the provider supplies. Bag count is for the whole party. Weight, equipment, ticket terms, comfort and seat attributes remain unverified.
- The globe uses airport coordinates, representative airports for several city codes, and outbound great-circle arcs. Without reported layovers the arc connects endpoints. It does not show an actual aircraft track. Low power uses the flat map.
- Smart search is a limited English parser. Review its interpretation before using it. It cannot verify baggage weight.
- Offline mode supports the shell and saved data. Maps need an initial online load. Live searches and booking links require a network connection.

## Fare sources

[OpenAPI](https://whentofly.io/openapi.json) documents browser CORS, keyless search, seller checks and unchanged booking links. The app tags requests with out-aerion and preserves the returned book_url. WhenToFly may earn affiliate commissions. Observations can be old or incomplete. Recheck requests a seller lookup on a named route, subject to quota. The seller makes the final offer. No airline inventory or airline-direct handoff is guaranteed.

The provider review included Skyscanner, Kiwi Tequila, Duffel, Amadeus, Travelpayouts, Lufthansa and Ryanair. No additional verified, credential-free browser integration with equivalent search and booking functionality was established. Never add private provider credentials to client code. An upstream source mentioned in a provider response does not imply a separate AERION integration.

## Development

Run `bash build.sh` with Node 22+ and GNU shell tools, then `python3 -m http.server 3000 --directory dist`. The build runs syntax checks and test.mjs and stamps the service worker from a digest of the static assets. Use localhost or HTTPS. No third-party scripts are loaded from a CDN at runtime.

## Assets

- Airport data derived from [mwgg/Airports](https://github.com/mwgg/Airports), see airports-license.txt. Codes can include airports without commercial service.
- Three.js r160 and Lucide static icons 0.468.0, see three-license.txt and icons-license.txt. Earth textures from [three-globe examples](https://github.com/vasturiano/three-globe/tree/master/example/img).
- Unsplash images [wing](https://images.unsplash.com/photo-1436491865332-7a61a109cc05), [London](https://images.unsplash.com/photo-1513635269975-59663e0ac1ad), [Tokyo](https://images.unsplash.com/photo-1513407030348-c983a97b98d8), [Copenhagen](https://images.unsplash.com/photo-1513622470522-26c3c8a854bc) and [Dubai](https://images.unsplash.com/photo-1512453979798-5ea266f8880c).
