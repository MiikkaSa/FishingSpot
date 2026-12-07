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

## Purenta-arvio (vaihe 1)

Pisteytys on `shared/scoring/`-kansiossa, ja se on puhdas, testattu funktio ilman verkkokutsuja:

- `curves.ts` – osapistefunktiot: jokainen säätekijä muunnetaan osapisteeksi 0–1. Tavanomainen sää antaa noin 0,5–0,6, vain selvästi suotuisa lähelle 1.
- `profiles.ts` – lajiprofiilit: painot (määrittelydokumentin taulukko) ja mitä olosuhteita laji suosii.
- `score.ts` – tuntipisteet 0–100, aikaikkunat (kynnys 70, enintään 3 päivässä) ja sääntöpohjaiset syyt.

`/api/week?species=kuha` palauttaa arvion halutulle lajille (oletus `yleinen`). Käyrien arvot ovat alustavia: säädä niitä kokemusten mukaan ja aja `npm test`.

## Perustelut (Claude)

`GET /api/day?lat=&lon=&date=VVVV-KK-PP&species=` palauttaa päivän yhteenvedon ja jokaisen aikaikkunan perustelun.

1. Ensin katsotaan Neonin välimuisti. Avain muuttuu vain, kun päivän ikkunat tai niiden pisteet muuttuvat, joten uusi sääennuste ei aina vaadi uutta Claude-kutsua.
2. Muuten kysytään Claudelta (`claude-haiku-5-5`, strukturoitu JSON-tuloste). Claude saa vain pisteytyksen tulokset ja säätiedot, ja sitä kielletään keksimästä muuta.
3. Jos avainta ei ole, päiväkatto (`CLAUDE_DAILY_LIMIT`) on täynnä tai Claude epäonnistuu, palautetaan sääntöpohjainen perustelu. Päivänäkymä toimii siis aina.

Prompti ja tulosteen skeema: `api/_lib/explain.ts`. Taulut `explanation_cache`, `usage_daily` ja `rate_limit` luodaan automaattisesti (`api/_lib/db.ts`).

**Pyyntörajoitus:** `/api/day` sallii yhdestä IP-osoitteesta `RATE_LIMIT_PER_HOUR` pyyntöä tunnissa (oletus 60), ylitys palauttaa 429. IP-osoitteesta tallennetaan vain suolattu tiiviste. Ilman tietokantaa rajoitus ei ole käytössä.

## Seuraavaksi

- Paikkamerkintöjen lisäys, muokkaus, vienti ja tuonti
- Tuntisään näkymän uudistus
- Lajivalinta käyttöliittymään (V2)
