# FishingSpot

Kalastajan PWA-sovellus iPhonelle: viikon sää, purenta-arvio ja vesistöjen syvyyskartat.
Määrittelydokumentti: Kalastussovellus – määrittelydokumentti (Claude Docs).

Tämä on **vaihe 0 – tekninen kokeilu**. Sen tarkoitus on varmistaa oikealla iPhonella, että:

1. sovelluksen voi lisätä kotivalikkoon ja se aukeaa ilman Safarin palkkeja,
2. sijainti toimii myös kotivalikosta avattuna,
3. IndexedDB-data säilyy (Asetukset → Vaiheen 0 tarkistukset näyttää, montako päivää data on säilynyt),
4. Syken syvyystasot näkyvät kartalla,
5. MET Norwayn ennuste tulee backendin kautta.

## Teknologiat

| Osa | Valinta |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript |
| Kartta | MapLibre GL JS (`react-map-gl`), pohjakarttana OpenFreeMapin tumma tyyli |
| PWA | `vite-plugin-pwa` |
| Paikallinen data | IndexedDB (Dexie) |
| Datan haku | TanStack Query |
| Backend | Vercelin funktiot (`api/`) |
| Testit | Vitest |

## Kehitys

```bash
npm install
npm test            # yksikkötestit
npm run typecheck   # tyyppitarkistus
npm run build       # tuotantobuild
```

Paikallinen ajo:

- **Koko pino (suositus):** `npm i -g vercel`, sitten `vercel link`, `vercel env pull .env.local` ja `vercel dev`.
- **Pelkkä frontend:** `npm run dev`. Säähaku toimii, jos ohjaat `/api`-kutsut julkaistuun versioon:
  `API_PROXY_TARGET=https://<projekti>.vercel.app npm run dev`.

iPhone-testaus tehdään julkaistulla Vercel-osoitteella (HTTPS vaaditaan sijainnille ja PWA:lle).

## Ympäristömuuttujat

Katso `.env.example`. Vaiheessa 0 tarvitaan vain `MET_USER_AGENT`.
Aseta se Vercelissä: **Settings → Environment Variables**, kaikkiin ympäristöihin.

## Rakenne

```
api/
  week.ts            GET /api/week?lat=&lon= – MET Norwayn sää normalisoituna, CDN-välimuisti 30 min
  _lib/met.ts        MET Norwayn vastauksen muunnos (testattu)
shared/              frontendin ja backendin yhteiset tyypit ja koordinaattien pyöristys
src/
  pages/             Sää (viikko), Päivä, Kartta, Asetukset
  hooks/             sijainti (GPS / kartta, tallennus IndexedDB:hen), säähaku
  lib/mapLayers.ts   syvyystasojen WMS-osoitteet ja tasonimet
  lib/db.ts          IndexedDB: paikkamerkinnät ja asetukset
```

## Syvyysaineistot

- **Syke (järvet ja joet):** `https://paikkatiedot.ymparisto.fi/geoserver/inspire_el/ows`,
  tasot `EL.Syvyysalue`, `EL.ContourLine`, `EL.SpotElevation`. CC BY 4.0, lähteeksi Syke.
- **Traficom (merialueet):** syvyystasot (`Syvyysalue_a`, `Syvyyskayra_v`, `Syvyyspiste_p`) ovat
  Traficomin *rajoitetussa* WMS:ssä, jolla on suppeampi lisenssi. Taso on koodissa valmiina mutta
  pois käytöstä, kunnes käyttöehdot on tarkistettu (`src/lib/mapLayers.ts`, `disabledReason`).

Syvyystiedot eivät sovellu navigointiin, ja tämä näkyy kartan lähdemerkinnöissä.

## Seuraavaksi (vaihe 1)

- Pisteytysfunktio ja lajiprofiilit (`/api/week` palauttaa pisteet ja aikaikkunat)
- `/api/day` ja Clauden perustelut, välimuisti Neoniin
- Paikkamerkintöjen lisäys, muokkaus, vienti ja tuonti
