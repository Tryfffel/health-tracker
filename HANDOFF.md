# HANDOFF — health-tracker (Hälsodagbok)

Senast uppdaterad: 2026-11-14. Läs detta innan du ändrar något.

## Status just nu (2026-07-06)

Allt nedan är byggt, testat, deployat och live-verifierat under 2026-07-04→06: modulrefaktorn (charts.js + analytics.js), vyerna Idag/Insikter, sammanslaget form+batteri-kort, veckokortet, memoisering av samtliga ~47 motorer, kollapsbara Oura-grupper, utbyggd Idag-vy, batteri↔dagsform-kortet, riktiga Synka-knappen och självläkande auto-sync. Användarens GitHub-token (health-tracker-deploy) fick **Actions: Read and write** 2026-07-06 — självläkningen och Synka-knappen är alltså skarpa, FÖRUTSATT att tokenen är inklistrad i appens Inställningar på telefonen (verifiera: token visade "Never used" på GitHub 2026-07-06, så det kan behöva göras). Nästa öppna fråga är batteribaslinjen (backlog p. 4).

## Spikmatta (tillagt 2026-07-07)

Användaren började med spikmatta 2026-07-06 och ville logga + följa effekten. Byggt, testat och live-verifierat:

- **Loggning:** daglig tagg `🪡 Spikmatta` i "Dagens taggar → Övrigt" (bredvid Sjuk/Bastu/Kallbad) på Lägg till vikt. Sparas som `dayLogs[datum].spikmatta = true`. Syns även i dag-drilldownen (Historik).
- **Insikter-kort `🪡 Spikmatta & HRV`** (överst i renderInsights): visar för senaste natten Ja/Nej + HRV, och en HRV-graf över 90 dagar med rå HRV (tunn) + 7-dagars glidande snitt (fet) och en vertikal markör på första spikmatta-dagen (`SvgLineChart` markers).
- **Lag-korrelationsmatrisen** (`getOuraLagMatrix`, Oura-vyn): spikmatta läggs till som driver mot nästa dags Sömn/HRV/Humör/ViktΔ när ≥8 dagar är taggade (binär 0/1 över hela ouraData → varians finns eftersom dagar före 6 juli = 0).
- OBS: spikmatta testades även i getOuraWeightCorr men **togs bort** — fel hem (mäter mot vikt). Använd lag-matrisen/HRV-kortet.

## Oura-sync: härdning (2026-07-07)

Grundproblemet återkom: GitHubs cron hoppade över ALLA morgonkörningar 2026-07-07 (verifierat: 0 runs, senaste var 6/7 11:52 UTC). Roten till att självläkningen inte räddar det: **ingen GitHub-token låg i appens Inställningar** (verifierat live: `appSettings.ghToken` tom). Åtgärdat i kod:

- `autoDispatchIfStale` (index.html): misslyckas inte längre tyst utan token → visar en påminnelse (max 1/dygn). Efter dispatch pollas nu upp till ~3 min tills färsk data landat (i st.f. ett enda 90s-försök).
- Service worker (`sw.js` `halsa-v5`) + registreringen i index.html auto-uppdaterar nu: `reg.update()` på load + var 30:e min, och `controllerchange` → engångs `location.reload()` (guardad mot första besöket). Alltså inget behov av hård omladdning för att få ny version.
- **Kvar för användaren:** klistra in en fine-grained token (health-tracker, Contents + Actions: Read/write) i Inställningar → GitHub-token. Utan den fastnar Oura på gårdagens data när cron sviker; kör då manuellt Actions → Oura sync → Run workflow.

## Deploy denna session

Gjordes via Claude in Chrome mot användarens inloggade GitHub: `/upload/main` → dra in index.html/analytics.js/sw.js → Commit directly to main. Oura-workflowen kördes också manuellt via Actions → Run workflow (gav 7 juli-datan).

## Byggt 2026-07-13 → 08-23

**Kroppsmått.** Söndagsmätning i "Dagens taggar" utökad med Bröst/Lår/Arm (utöver Midja/Hals). Kort under Insikter: `📏 Mått & kroppsfett över tid`.
- Grafen plottar **förändring sedan första mätningen**, inte absoluta cm. Skälet: bröst ~102 och arm ~35 på samma axel tvingar spannet till 70 cm, då blir 2 cm midja 3 % av grafhöjden. Med delta blir samma 2 cm ~40 % (≈14× tydligare).
- Varje mått är en **klickbar filterknapp**: `startvärde → nuvarande` + samlad förändring. Klick döljer/visar linjen; y-skalan anpassas efter det som visas. Valet sparas i `localStorage['matt-dold']`.
- **WHtR** (midja/längd) med trafikljus, <0,50 grönt. Robustare än US Navy-fett%, som är känsligt för halsmåttet (1 cm hals ≈ 0,7 procentenheter).

**Taggar tillagda:** `spikmatta`, `situps`, `powerwalk` (dayLogs, Övrigt-raden).

**Toppblock v2** — `A.getTopSignals(ctx)`, renderas överst i Insikter som "🎯 Vad betyder det här idag". Rankar max 4 signaler på avvikelse mot egen baslinje × momentum × konfidens.
- Källor: kroppslarm, hälsoflaggor, sömnskuld/-överskott, största baslinjeavvikelsen, veckotrend, viktplatå/Wegovy-takt, WHtR, spikmatta, alkohol, sömnrytm, stillasittande, powerwalk.
- **Dedup sker på MÅTT, inte rubrik** — HRV kan aldrig visas två gånger.
- Konfidensviktning: n<8 → ×0,65, n<14 → ×0,8, n<30 → ×0,92.
- Säger uttryckligen "inget sticker ut" i stället för att hitta på.

**n-dämpning i korrelationskort.** `N_WEAK=14, N_OK=30`. Under 14 punkter gråas r-värdet och märks "prel. n=X"; 14–29 märks "tunt".

**Dubbelriktad molnsynk.** `A.mergeBackup(local, remote)` — UNION-merge, lokala poster kan ALDRIG raderas av molnet. Konflikt löses av den sida vars snapshot är nyast (`updatedAt`). dayLogs mergas **per fält**, så taggar från två enheter samma dag överlever båda. 22 enhetstester.
- `cloudSync()` körs vid appstart och 45 s efter senaste ändring (tidigare bara veckovis och bara uppåt).
- Alla blanka överskrivningar borttagna: "Hämta från molnet" och båda filimporterna mergar nu. Snapshot i `localStorage['sync-snapshot-before']` före applicering.
- **KRÄVER både GitHub-token OCH krypteringslösenord.** Per 2026-08-23 finns ingen `backup.enc` i repot → synken har aldrig kört → lösenordet är sannolikt tomt. Verifiera först av allt.

**Diagramfixar (charts.js)** — samma rot: viewBox stämde inte med elementet.
1. `svgPos()` — hover använder SVG:ns egen koordinattransform. Förut mappades musen linjärt över hela elementbredden trots att preserveAspectRatio centrerar ritytan; vid viewBox-x 700 behövde man peka ~75 px för långt höger.
2. `useBoxWidth()` — viewBox sätts till uppmätt bredd (ResizeObserver) i stället för fast 800, så diagrammen fyller hela bredden.
3. `ref: true` på linjer — referenslinjer (målvikt) styr inte y-skalan. Viktkurvan blev ~1,9× brantare.
4. Legenden radbryts (`LEGW=130`) — förut trunkerades poster på smal skärm.
5. Tidsproportionell x-axel när datapunkter har `t` (timestamp).

**Wegovy-fixar.**
- Monte Carlo: veckodeltan normaliseras mot faktiskt antal veckor. Buggen bokförde en flerveckorslucka (juli utan våg) som EN veckas nedgång → för optimistisk prognos (−0,68 mot sanna −0,55).
- Dossteg under 14 dagar gråas med "för kort period" — 5 dagars data drunknar i vätskebrus.
- Takten visar sitt underlag: "−0,39 kg/v · 25 vägningar över 27 dagar", gult vid tunt underlag.
- Veckocoachen: >4 kg/vecka rapporteras som datafel, inte trend.

**Service worker.** `halsa-v6`. Navigations-fetch använder `cache:'no-cache'` — utan det gick den via HTTP-cachen och Pages max-age serverade gammal index.html i upp till 10 min, vilket tvingade fram hård omladdning trots "network-first".

## Yoga (tillagt 2026-11-14)

Smart yogaplan (Move With Nicole) som anpassar sig efter gympassen. Ersätter den fristående sidan yogaveckan.vercel.app.

- **Fil:** `yoga.js` (laddas efter analytics.js), exponerar `window.Yoga = { View, Today, plan, ... }`. Vyn `yoga` i menyn och kortet "Dagens yoga" på Idag.
- **Data:** yogapass sparas som vanliga `workouts` med `type:'Yoga'` och `yoga:<videoId>`, så de räknas i Träning, veckostatistik, årsmål och kroppsbatteri. Gym räknas som gjort om det finns ett `Styrketräning`-pass samma dag; avbockning i yogakalendern skapar ett sådant med `gymPlan:true` (30 min). Planerade gympass i `gymPlan` (`gym-plan` i storage): `{datum: {t:'ben'|'over'|'hel'|null, u:ms}}`, `t:null` = borttaget.
- **Återkommande gym:** måndag + fredag + onsdag udda ISO-veckor från 2026-11-16 (`defaultGym` i yoga.js, undantag i `GYM_SKIP`). En post i gymPlan för datumet går före, även `t:null`.
- **Planeringsregler** (`Yoga.plan`): gymdag → vanligt morgonflöde (20/25 min); dagen efter → Stretch Routine (Everyday efter överkropp, Flexibility på helg); yogastyrka på lunchen max 2/vecka, bara mån/ons/fre (tis och tor är kontorsdagar) och utan gym dagen före/samma/efter; lördagens stora pass flyttas till söndag om fredag är gymdag.
- **Rotation (2026-11-14):** varje roll växlar pass mellan jämna och udda ISO-veckor (`R(jämn, udda)` i `Yoga.plan`). Nya pass från kanalgenomgången: Feel Good Yoga, Yoga Full Body Stretch, Hips-flow, Yoga Stretch Flexibility, Strong Yoga, Daily Yoga Stretch.
- **Tombstones:** `deletedIds` (`deleted-ids`) fylls av `deleteWorkout`. `mergeBackup` tar union av dem och filtrerar bort raderade pass, så molnsynken inte väcker liv i dem. gymPlan mergas per datum, nyast `u` vinner.
- **Import:** Yoga-vyn har "Importera historik från yogaveckan.vercel.app" som läser den sidans säkerhetskopia (array eller `{log, gym}`).
- **Cache:** yoga.js laddas som `yoga.js?v=ÅÅÅÅMMDDnn` i index.html. Höj versionen vid varje ändring av yoga.js, annars kan Safari hålla kvar den gamla filen.
- SW-cache bumpad till `halsa-v8` och `yoga.js` tillagd i ASSETS.

## Kroppsbatteriet: stress relativt (2026-11-14)

Stressavdraget i `getBodyBattery` räknas nu mot 30-dagarssnittet: `-(stress_igår − snitt) × 0,08`, begränsat till −8…+15 poäng. Förut absoluta minuter (0,1/min, max 20), vilket gav ~−11 en vanlig dag (snittet ~110 min) och höll normaldagar runt 50 trots dagsform 80+. Faller tillbaka på gamla formeln om baslinje saknas. analytics.js laddas med `?v=` i index.html, höj den vid ändring.

## Service worker omskriven (2026-11-14, `halsa-v9`)

Safari fastnade på gammal index.html: gamla SW:n gjorde `fetch(req, {cache:'no-cache'})` på navigeringsrequesten, vilket Safari kastar på, och catch-grenen serverade cachad index.html för alltid. Nu hämtas egna filer med URL-strängen och `cache:'no-store'`, cachen används bara offline. Registreringen har `updateViaCache:'none'`. Nödutgång: `?reset=1` avregistrerar SW och tömmer cacheminnen (localStorage orörd). `window.APP_VERSION` visas bredvid datumet i sidomenyn, uppdatera den vid deploy så det går att se vilken version en enhet kör.

## 2026-11-15: synkuppsättning, yogaeffekt, alkoholregel

- **Synk:** knapp som öppnar GitHubs sida för fine-grained token förifylld via URL-parametrar (namn, Tryfffel, 366 dagar, contents+actions write). Repovalet går inte att förifylla. Knappen "Skapa lösenord åt mig" genererar ett lösenord med crypto.getRandomValues, visar det och kopierar det.
- **Yogaeffekt** (`effect` i yoga.js): Oura 28 nätter före YOGA_START mot sedan start, och natten efter yogadag mot utan (kräver ≥5 i varje grupp). Yoga-vyn får `ouraData` via yogaProps.
- **Alkohol i batteriet:** 5 p/enhet max 20, men högst −5 om natten ändå var bra (sömn ≥ 75 och HRV ≥ 95 % av baslinjen).

## Yogaplan 2026-11-21

Yogan körs på morgonen. Inget lunchpass längre: yogastyrkan (Pilates/Power 25 min, växlar per vecka) läggs som morgonpass på vardagar utan gym intill (i praktiken onsdag de veckor onsdagsgymmet uteblir). Lördag är alltid ett dynamiskt flöde (vinyasa jämna veckor, Daily Flow Full Body udda), även dagen efter fredagsgym. Söndag lugn rörlighet (Yoga Stretch Flexibility / Hips Flow).

## Meditation 2026-11-27

Tony Robbins borttagen ur rotation och bibliotek (posterna ligger kvar i `MED` så gamla loggar visas). Ny rotation: mån Reset Your Mind, tis Unstoppable, ons Elevate Your Morning, tor breathwork, fre Most Incredible Day, lör Start a Good Day, sön tacksamhet. Tis/fre/lör är My Peace of Mindfulness, som David gillar.

## Hot yin (2026-11-24)

Studiopass i yoga.js: `P['yin-sats']` (60 min, kategori `yin`, egen `url` i stället för YouTube). Visas som bonusrad på lunchen varje tisdag utan gym. Loggas som vanligt yogapass (type Yoga, intensitet 1) och räknas i yogaminuterna.

## Meditation (2026-11-16)

Meditation efter yogan i yoga.js (`MED`, `MED_WEEK`, `medPlan`). Loggas i `dayLogs[datum].med = videoId` ('' = avbockad, så synkens fältmerge inte återställer den). Veckorotation: mån Reset Your Mind, tis Tony Robbins priming, ons Elevate Your Morning, tor breathwork, fre Tony 10-min priming, lör Most Incredible Day, sön tacksamhet. Var gårdagens stress_high_min minst 40 % över 30-dagarssnittet blir det NSDR i stället.

## Deploy — lärdomar (viktigt)

- **`file_upload`-verktyget fungerar inte** i Cowork-sessioner: klienten konverterar sökvägarna innan de når värden.
- **Fungerande metod:** styr webbläsaren, hämta filen, patcha i sidan, lämna in via DataTransfer:
  1. Hämta ALLTID via GitHubs API med `Accept: application/vnd.github.raw` — `raw.githubusercontent.com` är CDN-cachad och har serverat filer utan nyss gjorda commits. Det höll på att radera en fix.
  2. Exakt strängmatchning, **verifiera att varje ersättning träffar precis en gång** före commit.
  3. `input.files = dt.files` + dispatcha **bara** `change` (drop + change ger dubbletter).
  4. Base64-avkodning av 270 KB index.html i sidan tajmar ut — använd raw-headern.
- Pages-bygget kan misslyckas på "Set up job" (GitHubs infra, inte koden) — kör om via Actions → Re-run all jobs.

## Öppna frågor

1. Krypteringslösenordet för molnsynken (se ovan) — högsta prioritet.
2. Vilopuls +16 slag och HRV −72 % sedan januari. Troligen Wegovy + långvarigt kaloriunderskott; David uppmanad att ta upp det med förskrivaren. Morgonbriefen är instruerad att behandla detta som känt, inte som nytt mysterium.
3. Batteribaslinjen — ska den rulla långsammare nu när HRV skiftat nivå?

## Grundfakta

- **Repo:** github.com/Tryfffel/health-tracker (publikt) · **Live:** tryfffel.github.io/health-tracker/
- **Teknik:** React 18 + Tailwind via CDN, ren JS (`h = React.createElement`, ingen JSX/bygg). Tre filer, laddade via script-taggar i denna ordning:
  - `charts.js` — egna SVG-diagramkomponenter (`SvgLineChart`, `SvgBarChart`, `SvgScatter`, `SvgDonut`), exponeras globalt via IIFE.
  - `analytics.js` — ALLA analysmotorer som rena funktioner under `window.Analytics` (~35 st). Explicita databeroenden som argument, inga React/DOM-beroenden, deterministiska (Monte Carlo seedas med mulberry32). Inkluderar även Wegovy-motorerna (`getWegovyDoseResponse`, `getWegovyTakt`, `getWegovyMonteCarlo`, `getWegovyCycle`).
  - `index.html` (~3700 rader) — komponenten, vyerna och all UI.
- **Memoisering:** alla tunga motorer beräknas på komponent-topplevel med `useMemo` och rätt beroendelistor (sök på "Memoiserade analysmotorer"). De räknas ALLTSÅ INTE om per tangenttryck. Verifierat headless: 0 omräkningar över 6 re-renders. Nya motorer: lägg i analytics.js + useMemo på topplevel — ALDRIG beräkning direkt i renderfunktionerna (renderOura/renderWegovy körs villkorligt → hooks är förbjudna där).
- **Deploy:** ladda upp filer via GitHubs webb ("Add file → Upload files", `/upload/main`). Sandboxade AI-sessioner är inte git-inloggade; CM6-webbeditorn är opålitlig för stora filer. GitHub Pages deployar automatiskt (~1 min).
- **Datalagring:** användardata (vikt/träning/humör/Wegovy/experiment) i localStorage per enhet. Oura-data i `oura-data.json` i repot.

## Vyer

- **Idag** (`overview`): påminnelser (dos/vikt/backup), platåvarning, sammanslaget kort "Kroppsbatteriet + Dagens form" (batteriet som siffra + 14-dagarsstaplar med drilldown, formens träningsrekommendation som text + nyckeltalsrutor Dagsform/Sömn/HRV/Vilopuls med baslinjepilar, ram färgad efter formnivå), "🌙 I natt"-kort (sömntid m. 7d-snitt, effektivitet, djup/REM, insomning), hero med aktuell vikt/målprogress, snabbstatusrad (loggstreak · steg igår + 7d-snitt · veckans pass) och snabbknappar (Logga vikt / Logga pass).
- **Insikter** (`insights`): tvillingdagar, **veckokortet** (ETT kort: veckoscore + betyg + dag-prickar + 5 delpoäng-barer + jämförelsetabell med kolumnerna "För N v sedan / Förra veckan / Denna vecka / Skillnad", N väljs 1/4/12), statkort, prognos till målet, träningskorrelation, smarta insikter, humör & samband, receptet på bästa dagar, experimentmotorn, grafer (vikt/BMI/humör). Månadssummeringen är BORTTAGEN (finns som tabell i Historik).
- **Oura:** hero "Senaste natt" alltid synlig, resten i **kollapsbara grupper** via `ouraGroup()`-hjälparen: 🧭 Status (veckocoach, hälsoflaggor & kroppslarm, baslinjer 7d vs 30d, trender & rekord) / 🌙 Sömn (regularitet & social jetlag, sömnbanken, läggtid & kronotyp, dagsljus & säsong) / 👟 Aktivitet (aktivitetsbalans) / 🔗 Samband (lag-korrelationsmatris, Oura ↔ vikt, kroppsbatteri ↔ dagsform-scatter med Pearson r via `getBatteryVsForm`) / 📈 Grafer (överlagring, sömnstadier, aktivitet, sömnkvalitet, andning, stress, temperatur). Öppna-state i `ouraOpen` (topplevel), Status öppen som default.
- **Övriga:** Lägg till vikt (+ dagens taggar), Träning, Historik (året i pixlar, månad-för-månad-tabell, mätningstabell med dag-drilldown), Viktminskning/Wegovy, Provsvar (Neko Health), Inställningar.

## Oura-pipelinen

- `.github/workflows/oura-sync.yml` körs **5 ggr varje morgon** (03:45–08:00 UTC, gratis-GitHub skippar ofta enstaka körningar) + manuellt via Actions → Run workflow. Committar bara vid dataändring.
- Token i repo-secret `DASHBOARD` (workflow läser `OURA_TOKEN || DASHBOARD`).
- Hämtar ~200 dagar × ~35 fält: sömn (score, stadier, effektivitet, latens, puls, HRV, andning), dagsform, aktivitet, stress, SpO2, temp, läggtider, resiliens, VO2max, kärlålder.
- Appen läser `oura-data.json?t=<timestamp>` (cache-bust) + auto-sync om >2h.
- **↻ Synka-knappen** triggar hela workflowen via GitHub API (`workflow_dispatch`) om GitHub-token finns i Inställningar, och pollar sedan tills ny data committats (~1 min). Kräver **Actions: write** på tokenen; utan den (403) faller knappen tillbaka till att hämta senast committade och visar en förklarande toast. Utan token: bara hämtning.
- **Självläkande auto-sync** (`autoDispatchIfStale`, 2026-07-06): när appen öppnas och nattens data saknas (senaste datum < idag) och token finns, triggas workflowen tyst automatiskt (throttlad till 1 gång/2h via localStorage-nyckeln `oura-auto-dispatch`), följt av tyst omhämtning efter 90 s. Detta neutraliserar GitHubs opålitliga cron-schema — morgonrutinen "öppna appen" räcker för färskt data. Utan token händer inget (som förr).
- **Oura-vyns alla motorer** (`getOuraHealth`, `getOuraCoach`, `getOuraWeightCorr`, `getOuraLagMatrix`, `getOuraSleepRegularity`, `getOuraUnusualNight`, `getOuraBedtime`, `getOuraActivityBalance`, `getOuraLongTerm`, `getOuraSleepBank`, `getOuraDaylight`) ligger i analytics.js och är memoiserade på topplevel med `Analytics.fn ? ... : null`-guards (skydd mot CDN-race med gammal analytics.js). renderOura innehåller bara vy-formatering (chartData, overlay, aliaser).

## Wegovy-funktioner

Titreringsplan med olika längd på första steget (`first_step_weeks`, hans plan: 6v på 0,25 → 4v-intervall), respons per dossteg, prognosgraf, Monte Carlo-simulering (seedad mulberry32, 2000 sims), milstolpar 5/10/15/20% + STEP 1-jämförelse, biverkningar per dos, takt + signal/brus, injektionscykeln. Injektionsdag inställbar. Första dosen sätter protokollets startdatum. Motorerna ligger i analytics.js och är memoiserade på topplevel.

## Service worker (`sw.js`, cache `halsa-v4`)

- Network-first för navigering och oura-data.json.
- Lokala `.js`-filer: network-first med **`cache: 'no-cache'`** — VIKTIGT: GitHub Pages serverar med `max-age=600`, och utan no-cache fastnar gamla charts/analytics i browserns HTTP-cache i 10 min medan nya index.html redan gått ut → krasch vid mismatch. Rör inte detta utan att förstå det.
- Bumpa cachenamnet vid SW-ändringar.

## Deploy-checklista (följ varje gång)

1. Bygg → testa lokalt (jsdom-sele, se nedan) → `node --check` på alla ändrade .js.
2. Ladda upp via GitHub "Upload files", committa till main.
3. Vänta ~1 min. **Pages-deployen felar ibland** (deploy-jobbet, inte build) — kolla Actions → pages-build-deployment; vid rött: Re-run failed jobs. **OBS: GitHub Pages har en timkvot (~10 deployer/timme per repo).** Vid intensiva sessioner med många deployer ger deploy-jobbet "Deployment failed, try again later" upprepade gånger tills kvoten släpper (2026-07-05: 4 raka fel, löste sig efter ~20 min väntan + omkörning). Sajten kör senaste lyckade versionen under tiden — inget går sönder. Batcha hellre flera ändringar per deploy sent i en session.
4. Verifiera live med `document.body.innerText`-checkar + konsolfel (screenshot-verktyg i AI-sessioner renderar sidan konstigt).
5. **CDN-race:** om index.html börjar ANVÄNDA nya funktioner i analytics.js kan filerna propagera olika snabbt → kort kraschfönster. Bakåtkompatibla tillägg (bara nya funktioner i analytics.js) är ofarliga. Vid beroende ändringar: deploya helst analytics.js först, index.html efter — eller acceptera minuters glapp (sw-fixen no-cache läker det vid nästa laddning).

## Lokal testning (dokumenterat arbetssätt)

Headless jsdom-sele (byggd 2026-07-04, återskapas lätt): npm-installera `jsdom react@18 react-dom@18`, ladda React UMD + charts.js + analytics.js + inline-scriptet i en JSDOM-instans, seeda localStorage med ~90 dagars testdata (entries/workouts/doser/protokoll/experiment), stubba `fetch` för oura-data.json → lokala filen, rendera, klicka nav-knappar via dispatchEvent, assert:a på `document.body.textContent`. Fångar även hooks-fel och referensfel. Komplettera med anropsräknare på `window.Analytics.*` för att verifiera memoisering.

## Backup

Manuell JSON, krypterad .enc (AES-256-GCM, PBKDF2 150k), automatisk veckovis krypterad push till repot (`backup.enc`) om GitHub-token (fine-grained, Contents:write) + lösenord fyllts i under Inställningar. Påminnelse-banner efter 7 dagar.

## Inställningar

Målvikt, tempo, längd, årsmål, injektionsdag, stegmål ×2, sömnbehov, latitud, GitHub-token, krypteringslösenord.

**Humörskala:** 😞😕😐🙂😄 (Tungt/Sådär/Ok/Bra/Toppen) — definierad EN gång som `MOOD_EMOJIS`/`MOOD_LABELS`.

## Backlog (prioriterad)

1. **SMHI-väderdata** — temperatur/nederbörd/soltimmar via metobs-API i oura-sync.yml (kräver val av mätstation, fråga användaren om ort), korsas mot humör/sömn som dagsljuset.
2. Redigera träningspass & doser i efterhand; push-notiser (SW finns); midjemått; biverknings-tidslinje.
3. Läkarrapport-PDF (avböjd tidigare, kan bli aktuell inför uppföljning).
4. Ev. rullande/långsammare baslinje i kroppsbatteriet — vid varaktiga HRV-skiften (som sommaren 2026) blir batteriet strukturellt lågt med fast 30-dagarsbaslinje. Designbeslut, diskutera med användaren först.

## Kända egenheter

- GitHub-schemalagda körningar är opålitliga → därav 5 cron-tider. Manuell körning: Actions → Oura sync → Run workflow.
- Pages deploy-jobbet felar ibland slumpmässigt → Re-run failed jobs.
- VO2max är null tills ringen fått pulspass.
- Integritet: användaren har medvetet accepterat att namn/mail syns i commit-historik och att repot är publikt (privat kräver GitHub Pro för Pages).
- Screenshot-verktyg i AI-sessioner renderar sidan konstigt — verifiera med `document.body.innerText`-checkar istället.
- I renderWegovy skuggar lokala `var todayStr = toDateStr(today)` den yttre funktionen `todayStr()` — var uppmärksam vid ändringar där.

## Användarens preferenser

Datanörd — vill ha statistiskt hederliga analyser (effektstorlekar, konfidens, brus vs signal), inga förenklade "wellness"-floskler. Bygg → testa lokalt → node --check → deploya → verifiera live. En sak i taget, deploya aldrig halvfärdigt. Svenska i all UI-text.

## Yoga 2026-12-05: helgtak, byten, nattregel och insikter

- Helg (lör, sön) har högst 20 min. Lördag Feel Good Yoga eller Everyday Yoga, söndag Yoga Full Body Stretch (jämna veckor) eller Strong Yoga (udda). Höftflödet (HIuJA4xS4WM) ligger nu på torsdagar. Vardagar minst 25 min.
- `plan(d, gymPlan, workouts, ctx)` tar `ctx = { oura, dayLogs }`. Eget byte sparas i `dayLogs[datum].yswap`: `lugn`, `kort`, `tuff`, `plan` (planens pass trots dålig natt) eller `''`. `variant()` väljer passet.
- Nattregel (`nightOf`): sömn eller dagsform minst 8 poäng under 30-dagarssnittet ger ett lugnare pass, om dagens Oura-rad finns. Oura synkas ofta först efter morgonyogan, så knapparna är huvudvägen.
- `insights(oura, workouts, dayLogs)`: kontinuitet (veckomål 160 min), balans senaste 14 dagarna, passtyp mot nästa natt, meditation med och utan. Under fem observationer visas inga siffror, under 14 märks de som preliminära.
- Meditation: samma pass varje dag (qQ4vD5FdOKM), stressregeln borttagen.
- Progression (`level`, `LEVELS`): nivå 2 från yogavecka 8, nivå 3 från vecka 12. Kräver minst 10 yogadagar av de 14 före veckans måndag, annars hålls nivån kvar. Styr styrkepasset, torsdagens flöde, söndagen och måndagens gymdagspass i `plan`.
- Veckogenomgång (`weekReview`): senast avslutade veckan, på söndagar den innevarande. Gjort, Oura mot fyra veckor före och en regelstyrd justering för nästa vecka.
- Kvällspass (2026-12-06): frivillig rad `evening` i `plan` från 6/12, Move With Nicole Stretch & Cool Down (D0LvavdptdM, 13 min). Loggas som vanligt yogapass, räknas inte i balansen och döljer inte bytesknapparna. Insikter jämför natten efter med nätter utan (sömn, HRV, insomningstid).
- 2026-12-07: sw.js v10 rör inte längre navigeringen (Safari visade tom sida). Egna filer nätet först, cache som reserv, sist vanlig fetch.
- 2026-12-07: kvällsraden är Legs up the wall (legs-wall, 10 min, ingen video). Nicoles D0LvavdptdM är alternativ. Båda räknas som kvällspass (isEve) i insikterna.
- 2026-12-08: yoga pilates varje tisdag från 15/12 (TUE_PILATES_FROM). Onsdag utan gym blir stretch, från nivå 2 Power Yoga varannan vecka. Gym oförändrat: mån, fre, varannan ons.

## Ny design, steg 1 (2026-12-14): meny och startsida
- Menyn: fyra huvudval (HUVUD: Idag, Plan, Kropp, Insikter) som var och en pekar på befintliga vyer, + Logga (vy 'add'), och Historik, Inställningar, Backup längst ner (MER). Grupper med flera vyer får flikar överst (VYNAMN). Mobil: fast flikrad nertill med Logga i mitten, klassen bara-mobil döljs från 768 px.
- Startsidan (renderOverview): hälsning, påminnelser bara när något väntar, Dagens yoga + kroppsbatteri, fyra nyckeltal (vikt, midja, vilopuls, HRV från senaste hela natten), veckan som sju rutor, veckans insikt och I natt. Viktkortet (hero) och snabbstatus är borttagna från startsidan.
- Skisserna för resten ligger på Design-canvasen "Hälsodagbok, ny design".
