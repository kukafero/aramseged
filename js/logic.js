/**
 * Áramsegéd – számítás, tarifák, szövegek.
 *
 * Árak (áfával, végfelhasználói, ha nincs külön jelezve):
 * - A1 és B végár: MVM Next lakossági árlista, ellenőrizve 2026. november 28.
 *   Összegzés: ÉrtékElem, „Áramár 2026”, az MVM Next „Árak 2022. augusztus 1-től”
 *   listája alapján, hálózati területenként.
 * - Lakossági piaci ár a keret fölött: MVM Next gyakori kérdések (A1/A2: 70,104 Ft/kWh,
 *   B: 60,935 Ft/kWh).
 * - A1/A2/B energiadíj (csak a termékár, rendszerhasználat nélkül) és a zónaidő:
 *   MVM Next egyetemes szolgáltatási üzletszabályzat, árszabályzat 2025. augusztus 1-től.
 *   A2 végár = ez az energiadíj + az A1 végár és az A1 energiadíj különbsége
 *   (a számlán lévő többi díj becslése). A saját számlán ellenőrizendő.
 * - H fűtési ár kiindulása a terület B végára, mert a szabály szerint fűtési idényben
 *   a H nem lehet drágább a legolcsóbb B alap árnál. Fűtési idényen kívül az A1 végár
 *   a kiindulás.
 * - B GEO: az üzletszabályzat szerint a lakossági ELMŰ-s B alap 108,4%-a.
 *   Új szerződés 2021. szeptember 1. óta nem köthető. Csak ELMŰ és ÉMÁSZ.
 * - Keret: 2523 kWh/év/mérési pont, augusztus 1. – következő július 31.
 * - Három okosmérős zóna (még azonos díjjal): 10/2024. (XI. 14.) MEKH rendelet
 *   és az MVM Next idősoros elszámolási tájékoztatója.
 *   Nappal 6–17, esti csúcs 17–22, völgy 22–6. 2025-ben a díj mindháromban azonos.
 * - Okosmérő-videó: Energiatudat – Gulyás Levente, 2026. december 10.,
 *   „Miért kell közel 1 millió új okosmérő Magyarországra 2030-ig?”
 */

export const APP_NAME = "Villanyszámla";
const KNOWN_APP_NAMES = new Set([APP_NAME, "Áramsegéd"]);
export const PRICE_AS_OF = "2026-11-28";
export const PRICE_AS_OF_HU = "2026. november 28.";
export const ANNUAL_LIMIT = 2523;
export const GEO_FACTOR = 1.084;

export const AREAS = [
  { id: "ELMU", name: "ELMŰ (Budapest és környéke)" },
  { id: "EMASZ", name: "MVM Émász" },
  { id: "DEMASZ", name: "MVM Démász" },
  { id: "EON", name: "E.ON Dél- és Észak-dunántúl, OPUS TITÁSZ" },
];

const A1_FULL = { ELMU: 36.208, EMASZ: 35.992, DEMASZ: 36.386, EON: 35.293 };
const B_FULL = { ELMU: 23.152, EMASZ: 22.682, DEMASZ: 22.962, EON: 23.52 };
const ENERGY_GROSS = {
  ELMU: { A1: 6.49, A2peak: 12.74, A2valley: 2.45 },
  EMASZ: { A1: 6.27, A2peak: 10.78, A2valley: 1.27 },
  DEMASZ: { A1: 6.67, A2peak: 11.37, A2valley: 1.33 },
  EON: { A1: 5.58, A2peak: 13.69, A2valley: 3.05 },
};

export const MARKET_A = 70.104;
export const MARKET_B = 60.935;
export const BASE_A = 153.035;
export const BASE_B = 50.165;

export function round3(n) {
  return Math.round(n * 1000) / 1000;
}

export function pricesForArea(area) {
  const id = A1_FULL[area] ? area : "ELMU";
  const a1 = A1_FULL[id];
  const b = B_FULL[id];
  const energy = ENERGY_GROSS[id];
  const rest = round3(a1 - energy.A1);
  return {
    a1,
    a1Market: MARKET_A,
    a2Peak: round3(energy.A2peak + rest),
    a2Valley: round3(energy.A2valley + rest),
    a2Market: MARKET_A,
    b,
    bMarket: MARKET_B,
    hHeat: b,
    hOff: a1,
    hMarket: MARKET_A,
    geo: round3(B_FULL.ELMU * GEO_FACTOR),
    baseA: BASE_A,
    baseB: BASE_B,
  };
}

export const TARIFFS = [
  {
    id: "A1",
    name: "A1 általános",
    short: "Egész nap ugyanannyi",
    blurb: "A legtöbb lakás tarifája. Reggel és este ugyanannyiba kerül.",
  },
  {
    id: "A2",
    name: "A2 csúcs és völgy",
    short: "Éjjel és hétvégén olcsóbb",
    blurb: "Csak ha a mérőd külön méri a csúcsot és a völgyet. Hétköznap nappal drágább, éjjel és hétvégén olcsóbb.",
  },
  {
    id: "B",
    name: "B éjszakai, vezérelt",
    short: "Bojler, hőtároló",
    blurb: "Külön mérő. A szolgáltató kapcsolja, naponta kb. 8 órára. A mosógép szinte mindig a rendes mérőn van, nem ezen.",
  },
  {
    id: "H",
    name: "H hőszivattyú",
    short: "Fűtési idényben olcsóbb",
    blurb: "Külön mérő, hőszivattyúra. Október 15. és április 15. között olcsóbb, és ez a rész nem eszik a 2523 kWh-s keretből.",
  },
  {
    id: "GEO",
    name: "B GEO",
    short: "Régi hőszivattyús tarifa",
    blurb: "Csak régi szerződés. Újat 2021. szeptember 1. óta nem kötnek. ELMŰ és ÉMÁSZ terület. Nincs 2523-as keret.",
  },
];

export const PRESETS = [
  { id: "mosogep", name: "Mosógép", mode: "cycle", kwhPerCycle: 0.9, cyclesPerWeek: 3, hint: "Egy mosás kb. 0,9 kilowattóra." },
  { id: "mosogatogep", name: "Mosogatógép", mode: "cycle", kwhPerCycle: 1.1, cyclesPerWeek: 4, hint: "Egy mosogatás kb. 1,1 kilowattóra." },
  { id: "szaritogep", name: "Szárítógép", mode: "cycle", kwhPerCycle: 2, cyclesPerWeek: 2, hint: "Egy szárítás kb. 2 kilowattóra." },
  { id: "suto", name: "Sütő", mode: "power", watts: 2000, hoursPerDay: 0.5, hint: "Sütés közben kb. 2000 watt." },
  { id: "fozolap", name: "Főzőlap", mode: "power", watts: 1500, hoursPerDay: 0.5, hint: "Főzés közben kb. 1500 watt." },
  { id: "mikrohullam", name: "Mikrohullámú sütő", mode: "power", watts: 800, hoursPerDay: 0.2, hint: "Melegítés közben kb. 800 watt." },
  { id: "vizforralo", name: "Vízforraló", mode: "power", watts: 2000, hoursPerDay: 0.2, hint: "Egy-két forralás naponta." },
  { id: "huto", name: "Hűtőszekrény", mode: "daily", kwhPerDay: 0.7, hint: "Egy átlagos hűtő kb. 0,7 kilowattóra naponta." },
  { id: "fagyaszto", name: "Fagyasztó", mode: "daily", kwhPerDay: 1, hint: "Egy átlagos fagyasztó kb. 1 kilowattóra naponta." },
  { id: "bojler", name: "Villanybojler", mode: "power", watts: 2000, hoursPerDay: 3, hint: "Ha külön éjszakai mérőn van, a beállításban a B tarifát válaszd." },
  { id: "klima", name: "Klíma", mode: "power", watts: 900, hoursPerDay: 4, hint: "Hűtés vagy fűtés, átlagos fokozat." },
  { id: "tv", name: "Televízió", mode: "power", watts: 70, hoursPerDay: 4, hint: "Egy mai tévé kb. 70 watt." },
  { id: "vilagitas", name: "Világítás, LED", mode: "power", watts: 40, hoursPerDay: 5, hint: "Néhány LED égő az egész lakásban." },
  { id: "vasalo", name: "Vasaló", mode: "power", watts: 2000, hoursPerDay: 0.2, hint: "Vasalás közben kb. 2000 watt." },
  { id: "porszivo", name: "Porszívó", mode: "power", watts: 700, hoursPerDay: 0.2, hint: "Porszívózás közben kb. 700 watt." },
  { id: "auto", name: "Elektromos autó", mode: "power", watts: 2200, hoursPerDay: 3, hint: "Otthoni konnektor, kb. 2,2 kilowatt. Fali töltőnél emeld a wattot." },
  { id: "ebike", name: "E-bike töltés", mode: "daily", kwhPerDay: 0.4, hint: "Egy töltés kb. 0,4 kilowattóra." },
  { id: "telefon", name: "Telefon töltés", mode: "power", watts: 10, hoursPerDay: 2, hint: "Egy telefon nagyon keveset eszik." },
  { id: "szamitogep", name: "Számítógép", mode: "power", watts: 80, hoursPerDay: 3, hint: "Laptop vagy asztali gép, átlagosan." },
  { id: "kave", name: "Kávéfőző", mode: "power", watts: 1000, hoursPerDay: 0.2, hint: "Főzés közben kb. 1000 watt." },
];

export const DEVICES = [
  { id: "mosas", name: "Mosógép" },
  { id: "mosogatas", name: "Mosogatógép" },
  { id: "fozes", name: "Sütő, főzés" },
  { id: "auto", name: "Elektromos autó" },
  { id: "ebike", name: "E-bike" },
  { id: "telefon", name: "Telefon" },
];

export const TIPS = [
  {
    title: "A1 tarifán a mosás ideje nem olcsóbb",
    text: "Ha általános A1 tarifád van, a kilowattóra reggel, délben és este ugyanannyi. A számlán az számít, hogy az évben beleférsz-e a 2 523 kilowattórába. Augusztus 1-től a következő július 31-ig tart ez a keret.",
  },
  {
    title: "A keret fölött majdnem dupla az ár",
    text: "A keret fölötti áram kb. 70 forint kilowattóránként, a kedvezményes kb. 36 forint. Egy-egy téli hónap még nem gond. Az egész év számít. A nagy gépek viszik el: bojler, klíma, sütő, autó, régi hűtő.",
  },
  {
    title: "Este 5 és 10 között a hálózat a legzsúfoltabb",
    text: "A szabály már ismeri a három napszakot: nappal 6-tól 17-ig, esti csúcs 17-től 22-ig, éjszakai völgy 22-től reggel 6-ig. 2025-ben a díj mindháromban még ugyanannyi volt. Ha később eltérő ár jön, az esti csúcs lesz a drága. A szokást addig is érdemes átrakni.",
  },
  {
    title: "Délben sok a napelemes áram az országban",
    text: "Nyáron délben több áram terem, mint amennyit a hálózat könnyen elnyel. Ezt hívják kacsa-görbének. Ha a mosást, a mosogatást vagy az autó töltését délre teszed, a hálózatnak segítesz. A1 tarifán a saját számlád ettől még nem lesz kisebb.",
  },
  {
    title: "Ha van napelemed, délben használd el",
    text: "Amit a tető termel, és azonnal elhasználsz, azt nem kell megvenned. Amit visszatáplálsz a hálózatba, azért jellemzően kevesebbet kapsz. Télen a napelem délben is keveset ad. Nyáron a déli óra a legjobb mosásra, töltésre, melegítésre.",
  },
  {
    title: "A telefon nem látszik a számlán",
    text: "Egy telefon töltése nagyjából egy forint. Az e-bike is apróság az autóhoz vagy a bojlerhez képest. Ahol spórolni lehet, az a nagy gépek ritkább vagy rövidebb használata.",
  },
  {
    title: "Villanybojler",
    text: "Ha van külön éjszakai (B) mérőd, a bojler azon menjen. Azt a szolgáltató kapcsolja, naponta kb. 8 órára, te nem időzíted. Ha a bojler a rendes mérőn van, egy időkapcsolóval éjszakára teheted. A1 tarifán ettől az ár nem lesz kisebb, csak a hálózatnak jobb.",
  },
  {
    title: "Elektromos autó",
    text: "Ne 5 órakor dugd be, ha ráér reggelig. Este 10 után töltsd, vagy délben, ha a napelem termel. Ma A1-en az ár ugyanaz. Ha később idősávos ár lesz, ez a szokás már pénzt ér. Egy óra töltés több kilowattóra.",
  },
  {
    title: "Az okos villanyóra nem duplázza az árat",
    text: "Az okosmérő egy műszer. Magától nem kapcsol le, és magától nem emeli az árat. Azért kell belőle közel egymillió 2030-ig (a helyreállítási tervben kb. 943 ezer, a pályázati tervben 947 368), hogy látszódjon, mikor fogy az áram, és később lehessen napszakos ár. Évi 4 000 kilowattóra fölött, és új napelemnél, gyakran ilyet szerelnek.",
  },
  {
    title: "Írd fel havonta az órát",
    text: "A szám a villanyórán egyre csak nő. Két felírás különbsége a fogyasztás. Ha minden hónapban felírod, látod, hogy a 2 523-as keret felé mész-e, még az éves számla előtt.",
  },
];

const nf = new Intl.NumberFormat("hu-HU");
const nf1 = new Intl.NumberFormat("hu-HU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf3 = new Intl.NumberFormat("hu-HU", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export function fmtInt(n) {
  if (!Number.isFinite(n)) return "–";
  return nf.format(Math.round(n));
}

export function fmt1(n) {
  if (!Number.isFinite(n)) return "–";
  return nf1.format(n);
}

export function fmt3(n) {
  if (!Number.isFinite(n)) return "–";
  return nf3.format(n);
}

export function fmtFtShort(n) {
  return `${fmt1(n)} Ft`;
}

export function fmtFtPrecise(n) {
  return `${fmt3(n)} Ft`;
}

export function fmtKwh(n) {
  if (!Number.isFinite(n)) return "–";
  const abs = Math.abs(n);
  if (abs >= 10) return fmt1(n);
  return new Intl.NumberFormat("hu-HU", { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(n);
}

export function budapestParts(date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Budapest",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
  });
  const bag = {};
  for (const part of fmt.formatToParts(date)) bag[part.type] = part.value;
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour,
    minute: Number(bag.minute),
    weekday: weekdayMap[bag.weekday] ?? 0,
  };
}

export function budapestOffsetHours(date) {
  const p = budapestParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return Math.round((asUtc - date.getTime()) / 3600000);
}

export function isBudapestDST(date) {
  return budapestOffsetHours(date) >= 2;
}

export function budapestDate(y, m, d, h, min = 0) {
  for (const offset of [1, 2]) {
    const utc = new Date(Date.UTC(y, m - 1, d, h - offset, min));
    const p = budapestParts(utc);
    if (p.year === y && p.month === m && p.day === d && p.hour === h && p.minute === min) return utc;
  }
  return new Date(Date.UTC(y, m - 1, d, h - 1, min));
}

export function isHeatingSeason(month, day) {
  if (month > 10 || month < 4) return true;
  if (month === 10) return day >= 15;
  if (month === 4) return day <= 15;
  return false;
}

export function isA2Valley(hour, weekday, dst) {
  if (weekday === 0 || weekday === 6) return true;
  if (dst) return hour >= 23 || hour < 7;
  return hour >= 22 || hour < 6;
}

export function gridLevel(hour) {
  if (hour >= 17 && hour < 22) return "bad";
  if ((hour >= 10 && hour < 15) || hour >= 22 || hour < 6) return "good";
  return "ok";
}

export function solarSeason(month) {
  if (month >= 4 && month <= 9) return "summer";
  if (month === 11 || month === 12 || month === 1 || month === 2) return "winter";
  return "shoulder";
}

export function levelForHour(hour, ctx) {
  const { tariff, solar, weekday, dst, month } = ctx;
  if (tariff === "A2") {
    const valley = isA2Valley(hour, weekday, dst);
    if (solar && hour >= 10 && hour < 15) return "good";
    return valley ? "good" : "bad";
  }
  if (solar && hour >= 10 && hour < 15) return "good";
  if (tariff === "B" || tariff === "GEO") return "ok";
  return gridLevel(hour);
}

function priceAt(hour, ctx, prices) {
  const { tariff, weekday, dst, month, day } = ctx;
  if (tariff === "A2") {
    const valley = isA2Valley(hour, weekday, dst);
    return valley ? prices.a2Valley : prices.a2Peak;
  }
  if (tariff === "B") return prices.b;
  if (tariff === "H") return isHeatingSeason(month, day) ? prices.hHeat : prices.hOff;
  if (tariff === "GEO") return prices.geo;
  return prices.a1;
}

function hourLabel(h) {
  return `${h} óra`;
}

export function explain({ tariff = "A1", solar = false, device = "mosas", date = new Date(), prices, area = "ELMU" }) {
  const usePrices = prices || pricesForArea(area);
  const parts = budapestParts(date);
  const dst = isBudapestDST(date);
  const ctx = {
    tariff,
    solar,
    weekday: parts.weekday,
    dst,
    month: parts.month,
    day: parts.day,
  };
  const hours = Array.from({ length: 24 }, (_, h) => ({
    h,
    level: levelForHour(h, ctx),
    ft: priceAt(h, ctx, usePrices),
  }));
  const now = hours[parts.hour];
  const copy = messageFor(device, parts, { tariff, solar, dst, prices: usePrices });
  return {
    parts,
    dst,
    hours,
    nowLevel: now.level,
    nowFt: now.ft,
    legend: legendFor(tariff, solar),
    flat: tariff !== "A2",
    ...copy,
  };
}

function legendFor(tariff, solar) {
  if (tariff === "A2") {
    return solar
      ? "Zöld: olcsóbb völgyidő, vagy délben a saját napelem. Piros: csúcsidő, hálózatból véve drágább."
      : "Zöld: völgyidő, olcsóbb. Piros: csúcsidő, drágább. Hétvégén egész nap völgyár van. Ünnepnapot az app nem néz, azon is völgyár jár.";
  }
  if (tariff === "B") {
    return "A B tarifán nem te választod az órát. A szolgáltató kapcsolja a külön mérőt, naponta kb. 8 órára.";
  }
  if (tariff === "GEO") {
    return "A GEO ára egész nap ugyanannyi. A hőszivattyúé, nem a mosógépé.";
  }
  if (tariff === "H") {
    return "A H tarifa ára egy napon belül nem változik. Fűtési idényben olcsóbb.";
  }
  if (solar) {
    return "Zöld: délben a saját napelem a legjobb. Piros: este 5 és 10 között a hálózatból menne, és a hálózat is zsúfolt. Az A1 ár ettől még egész nap ugyanannyi.";
  }
  return "Az ár egész nap ugyanannyi. A szín a hálózatot mutatja, nem a számlát. Zöld: délben és éjjel könnyebb. Piros: este 5 és 10 között a legzsúfoltabb.";
}

function messageFor(device, parts, { tariff, solar, dst, prices }) {
  const h = parts.hour;
  const midday = h >= 10 && h < 15;
  const evening = h >= 17 && h < 22;
  const night = h >= 22 || h < 6;
  const winter = solarSeason(parts.month) === "winter";
  const valley = tariff === "A2" && isA2Valley(h, parts.weekday, dst);
  const a1 = fmtFtShort(prices.a1);
  const peak = fmtFtShort(prices.a2Peak);
  const off = fmtFtShort(prices.a2Valley);
  const b = fmtFtShort(prices.b);
  const heat = isHeatingSeason(parts.month, parts.day);
  const hPrice = fmtFtShort(heat ? prices.hHeat : prices.hOff);
  const valleyStart = dst ? "23 óra" : "22 óra";

  if (device === "telefon") {
    return {
      level: "good",
      title: "A telefont bármikor töltheted",
      text: "Egy töltés nagyjából egy forint. Nem ezen múlik a számla. Nyugodtan dugd be, amikor kézre áll.",
    };
  }

  if (device === "ebike") {
    if (tariff === "A2" && !valley) {
      return {
        level: "ok",
        title: "Az e-bike apróság, de most drágább",
        text: `Egy töltés kb. 0,4 kilowattóra. Csúcsban ${peak}, völgyben ${off}. Ha ráér, ${valleyStart} után dugd be. A számlán ez akkor is kis tétel.`,
      };
    }
    return {
      level: "good",
      title: "Az e-bike töltése bármikor jó",
      text: tariff === "A2"
        ? `Most völgyidő van, ${off}. Egy töltés így is, úgy is apróság az autóhoz képest.`
        : `Egy töltés kb. 0,4 kilowattóra, nagyjából ${fmtInt(0.4 * prices.a1)} forint. Az autónál és a bojlernél sokkal több múlik.`,
    };
  }

  if (tariff === "B") {
    return bMessage(device, b);
  }

  if (tariff === "GEO") {
    return {
      level: "ok",
      title: device === "fozes" ? "Főzz nyugodtan" : "A GEO nem a háztartási gépeké",
      text: `A GEO ára egész nap ${fmtFtShort(prices.geo)}, és a hőszivattyúra szól. A mosógép, a sütő és az autó általában a rendes mérőn van. Új GEO szerződést 2021. szeptember 1. óta nem kötnek.`,
    };
  }

  if (tariff === "H") {
    return {
      level: device === "fozes" ? "ok" : "ok",
      title: device === "fozes" ? "Főzz nyugodtan" : "A H tarifa a hőszivattyúé",
      text: heat
        ? `Fűtési idény van. A H-mérő ára egész nap ${hPrice}, és ez a fogyasztás nem eszik a 2 523-as keretből. A mosógép általában nincs a H-mérőn.`
        : `Fűtési idényen kívül a H-mérő ára kb. ${hPrice}, és ilyenkor számít a 2 523-as keret. Az ár egy napon belül nem változik.`,
    };
  }

  if (tariff === "A2") {
    return a2Message(device, { valley, peak, off, valleyStart, solar, midday, winter });
  }

  return a1Message(device, { a1, solar, midday, evening, night, winter });
}

function bMessage(device, b) {
  const common = `A B tarifa kb. ${b}, de csak a külön mérőn. Azt a szolgáltató kapcsolja, naponta kb. 8 órára, többnyire éjjel. A pontos órát nem egy menetrend adja, hanem a mérő.`;
  if (device === "fozes") {
    return { level: "ok", title: "Főzz, amikor eszel", text: `${common} A sütő szinte biztosan a rendes mérőn van.` };
  }
  if (device === "auto") {
    return { level: "ok", title: "Az autó nem a B mérőn tölthető", text: `${common} Az autó a rendes konnektorba megy. Annak az ára a rendes tarifád szerint alakul.` };
  }
  return {
    level: "ok",
    title: "Ezt a gépet nem a B mérő időzíti",
    text: `${common} A mosógépet és a mosogatógépet te indítod, a rendes áramon.`,
  };
}

function a2Message(device, { valley, peak, off, valleyStart, solar, midday, winter }) {
  if (device === "fozes") {
    if (valley) {
      return { level: "good", title: "Most olcsóbb főzni", text: `Völgyidő van, kb. ${off}. Ha éhes vagy, ne halaszd. Csúcsban ugyanez ${peak} lenne.` };
    }
    return {
      level: "ok",
      title: "Főzz nyugodtan, ha éhes vagy",
      text: `Most csúcsidő van, kb. ${peak}. A vacsorát nem kell elhalasztani. Ha a nagy sütés ráér, ${valleyStart} után, vagy hétvégén, ${off} az ár.${solar && midday ? " Délben a napelem ezt még olcsóbbá teheti, ha éppen termel." : ""}`,
    };
  }
  if (solar && midday) {
    const winterNote = winter ? " Tél van, a napelem délben is keveset ad, de ami terem, azt jó elhasználni." : " Nyáron ilyenkor a tető sokat terem.";
    return {
      level: "good",
      title: device === "auto" ? "Igen, most jó tölteni" : "Igen, most jó idő",
      text: `A napelem a fontosabb: amit most elhasználsz, azt nem veszed meg a hálózatból.${winterNote} Hálózatról véve a csúcs kb. ${peak}, a völgy kb. ${off}.`,
    };
  }
  if (valley) {
    return {
      level: "good",
      title: device === "auto" ? "Igen, most olcsóbb tölteni" : "Igen, most olcsóbb",
      text: `Völgyidő van, kb. ${off}. Csúcsban ugyanez kb. ${peak} lenne. ${device === "auto" ? "Az autó sokat eszik, itt már látszik a különbség." : "A gép időzítőjével ide teheted a mosást."}`,
    };
  }
  return {
    level: "bad",
    title: device === "auto" ? "Most drága az autót tölteni" : "Most drágább",
    text: `Csúcsidő van, kb. ${peak}. Völgyidőben kb. ${off}. Várd meg a ${valleyStart}t, vagy a hétvégét: hétvégén egész nap völgyár van.${device === "auto" ? " Egy óra töltés több kilowattóra." : ""}`,
  };
}

function a1Message(device, { a1, solar, midday, evening, night, winter }) {
  if (solar && midday) {
    const winterNote = winter
      ? "Decemberhez közel a napelem délben is szerény. Ami terem, azt jó most elhasználni, de ne számíts nyári mennyiségre."
      : "A tető most adja a legtöbbet. Amit elhasználsz, azt nem kell megvenned.";
    return {
      level: "good",
      title: device === "auto" ? "Igen, most a legjobb tölteni" : "Igen, most a legjobb idő",
      text: `${winterNote} A hálózati ár ettől még ${a1} egész nap, ha a napelem nem fedezi.`,
    };
  }
  if (device === "fozes") {
    return {
      level: "ok",
      title: "Főzz, amikor eszel",
      text: `A sütő ára egész nap ${a1}. A vacsora nem drágább este. Ha a nagy sütés ráér, délelőtt a hálózatnak könnyebb.${solar && evening ? " Este a napelem már alig ad, a sütő a hálózatból megy." : ""}`,
    };
  }
  if (solar && !midday) {
    return {
      level: evening ? "bad" : "ok",
      title: device === "auto" ? "Inkább holnap délben töltsd" : "Inkább holnap délben",
      text: `Most a hálózatból menne, ${a1}-ért, és a napelem már keveset ad. A mosást és a töltést, ha ráér, délre időzítsd.${evening ? " Este 5 és 10 között a hálózat is a legzsúfoltabb." : ""}`,
    };
  }
  if (evening) {
    return {
      level: "bad",
      title: device === "auto" ? "Az autót, ha ráér, töltsd később" : "Most nem a legjobb idő",
      text: `Az ár egész nap ugyanannyi: ${a1}. Ettől a számla nem nő. Este 5 és 10 között a hálózat a legzsúfoltabb. Ha ráér, indítsd délelőtt, vagy este 10 után. Ami a számlán számít: az évi 2 523 kilowattóra.`,
    };
  }
  if (midday) {
    return {
      level: "good",
      title: device === "auto" ? "Igen, most jó idő tölteni" : "Igen, most jó idő",
      text: `Délben sok a napelemes áram az országban, a hálózatnak ez könnyebb. A te árad ettől nem lesz kisebb: egész nap ugyanannyi, ${a1}. A keret számít, évi 2 523 kilowattóra.`,
    };
  }
  if (night) {
    return {
      level: "good",
      title: device === "auto" ? "Tölteni lehet, az ár ugyanannyi" : "Mosni lehet, az ár ugyanannyi",
      text: `Éjjel csendesebb a hálózat. A1 tarifán ettől nem spórolsz forintot, az ár ugyanannyi: ${a1}. A keret számít: évi 2 523 kilowattóra.`,
    };
  }
  return {
    level: "ok",
    title: device === "auto" ? "Tölteni lehet" : "Mosni lehet",
    text: `Az ár egész nap ugyanannyi: ${a1}. Ez az óra sem drágább, sem olcsóbb. Délben és éjjel a hálózatnak egy kicsit könnyebb, mint este 5 és 10 között.`,
  };
}

export function hourNote({ level, tariff, ft, solar = false, hour = 0, month = 1 }) {
  const price = fmtFtShort(ft);
  if (solar && hour >= 10 && hour < 15) {
    const winter = month === 11 || month === 12 || month === 1 || month === 2;
    return winter
      ? "Déli óra. Télen a napelem keveset ad, de ami terem, azt jó ilyenkor elhasználni."
      : `Déli óra. Ha a napelem termel, ez a legjobb. A hálózati ár ${price}.`;
  }
  if (tariff === "A2") {
    return level === "bad" ? `Csúcsidő. Kb. ${price}.` : `Völgyidő, olcsóbb. Kb. ${price}.`;
  }
  if (tariff === "B") return `A B ára kb. ${price}. Ezt az órát a szolgáltató kapcsolja, nem te.`;
  if (tariff === "H" || tariff === "GEO") return `Ezen a tarifán az ár egész nap ${price}.`;
  if (level === "bad") return `Esti csúcs a hálózaton. Az ár ugyanannyi: ${price}.`;
  if (level === "good") return `A hálózatnak könnyebb óra. Az ár ugyanannyi: ${price}.`;
  return `Közepes óra. Az ár ugyanannyi: ${price}.`;
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function stepValue(n, delta, min, max, step) {
  const next = Math.round((n + delta) / step) * step;
  const fixed = Number(next.toFixed(4));
  return clamp(fixed, min, max);
}

export function applianceDailyKwh(item) {
  if (!item) return 0;
  if (item.mode === "cycle") {
    const per = Number(item.kwhPerCycle) || 0;
    const cycles = Number(item.cyclesPerWeek) || 0;
    return (per * cycles) / 7;
  }
  if (item.mode === "daily") return Number(item.kwhPerDay) || 0;
  const watts = Number(item.watts) || 0;
  const hours = Number(item.hoursPerDay) || 0;
  return (watts * hours) / 1000;
}

export function appliancePeriods(item) {
  const day = applianceDailyKwh(item);
  return {
    day,
    month: day * 30,
    year: day * 365,
  };
}

export function activeUnitPrice(tariff, prices, { overLimit = false, date = new Date() } = {}) {
  const parts = budapestParts(date);
  if (tariff === "A2") {
    const valley = isA2Valley(parts.hour, parts.weekday, isBudapestDST(date));
    if (overLimit) return { ft: prices.a2Market, label: "a keret fölötti árral", band: "market" };
    if (valley) return { ft: prices.a2Valley, label: "a mostani völgyárral", band: "valley" };
    return { ft: prices.a2Peak, label: "a mostani csúcsárral", band: "peak" };
  }
  if (tariff === "B") {
    return overLimit
      ? { ft: prices.bMarket, label: "a keret fölötti éjszakai árral", band: "market" }
      : { ft: prices.b, label: "az éjszakai B árral", band: "cheap" };
  }
  if (tariff === "H") {
    const heat = isHeatingSeason(parts.month, parts.day);
    if (heat) return { ft: prices.hHeat, label: "a fűtési idény árával", band: "heat" };
    return overLimit
      ? { ft: prices.hMarket, label: "a keret fölötti árral", band: "market" }
      : { ft: prices.hOff, label: "a fűtési idényen kívüli árral", band: "off" };
  }
  if (tariff === "GEO") return { ft: prices.geo, label: "a GEO árával", band: "geo" };
  return overLimit
    ? { ft: prices.a1Market, label: "a keret fölötti árral", band: "market" }
    : { ft: prices.a1, label: "a kedvezményes árral", band: "cheap" };
}

export function costOfKwh(kwh, ft) {
  return kwh * ft;
}

export function dateKey(r) {
  return r.y * 10000 + r.m * 100 + r.d;
}

export function dayNumber(y, m, d) {
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function dayDiff(a, b) {
  return dayNumber(b.y, b.m, b.d) - dayNumber(a.y, a.m, a.d);
}

export function rezsiYear(date) {
  const p = budapestParts(date);
  const startYear = p.month >= 8 ? p.year : p.year - 1;
  const febYear = startYear + 1;
  const leap = (febYear % 4 === 0 && febYear % 100 !== 0) || febYear % 400 === 0;
  return {
    start: { y: startYear, m: 8, d: 1 },
    end: { y: startYear + 1, m: 7, d: 31 },
    days: leap ? 366 : 365,
    label: `${startYear}. augusztus 1. – ${startYear + 1}. július 31.`,
  };
}

export function sortReadings(readings) {
  return [...readings].sort((a, b) => dateKey(a) - dateKey(b) || String(a.id).localeCompare(String(b.id)));
}

export function consumptionBlocks(readings) {
  const sorted = sortReadings(readings);
  const blocks = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (cur.breakBefore) continue;
    const days = dayDiff(prev, cur);
    const kwh = Number(cur.kwh) - Number(prev.kwh);
    blocks.push({
      from: prev,
      to: cur,
      days,
      kwh,
      valid: days > 0 && kwh >= 0,
    });
  }
  return blocks;
}

function clipBlock(block, start, end) {
  if (!block.valid) return null;
  const fromN = dayNumber(block.from.y, block.from.m, block.from.d);
  const toN = dayNumber(block.to.y, block.to.m, block.to.d);
  const startN = dayNumber(start.y, start.m, start.d);
  const endN = dayNumber(end.y, end.m, end.d);
  const lo = Math.max(fromN, startN);
  const hi = Math.min(toN, endN);
  if (hi <= lo) return null;
  const span = toN - fromN;
  const days = hi - lo;
  return { days, kwh: block.kwh * (days / span), fromN: lo, toN: hi };
}

export function limitReport(readings, date = new Date(), tariff = "A1") {
  const year = rezsiYear(date);
  const blocks = consumptionBlocks(readings).filter((b) => b.valid);
  let knownKwh = 0;
  let knownDays = 0;
  let minN = null;
  let maxN = null;
  for (const block of blocks) {
    const clipped = clipBlock(block, year.start, { y: year.end.y, m: year.end.m, d: year.end.d + 1 });
    if (!clipped) continue;
    knownKwh += clipped.kwh;
    knownDays += clipped.days;
    minN = minN == null ? clipped.fromN : Math.min(minN, clipped.fromN);
    maxN = maxN == null ? clipped.toN : Math.max(maxN, clipped.toN);
  }
  const capApplies = tariff === "A1" || tariff === "A2" || tariff === "B";
  if (!capApplies) {
    return {
      year,
      knownKwh: knownDays ? knownKwh : null,
      knownDays,
      projectedKwh: null,
      perDay: null,
      status: tariff === "GEO" ? "nocap" : "seasonal",
      limit: ANNUAL_LIMIT,
      capApplies: false,
    };
  }
  if (!knownDays) {
    return {
      year,
      knownKwh: null,
      knownDays: 0,
      projectedKwh: null,
      perDay: null,
      status: "unknown",
      limit: ANNUAL_LIMIT,
      capApplies: true,
    };
  }
  const perDay = knownKwh / knownDays;
  const projectedKwh = perDay * year.days;
  let status = "ok";
  if (projectedKwh > ANNUAL_LIMIT) status = "over";
  else if (projectedKwh > ANNUAL_LIMIT * 0.9) status = "close";
  return {
    year,
    knownKwh,
    knownDays,
    fromN: minN,
    toN: maxN,
    projectedKwh,
    perDay,
    status,
    limit: ANNUAL_LIMIT,
    capApplies: true,
    overKwh: Math.max(0, projectedKwh - ANNUAL_LIMIT),
  };
}

export function latestBlock(readings) {
  const blocks = consumptionBlocks(readings).filter((b) => b.valid);
  return blocks.length ? blocks[blocks.length - 1] : null;
}

export function previousComparable(readings) {
  const blocks = consumptionBlocks(readings).filter((b) => b.valid && b.days > 0 && b.days <= 40);
  if (blocks.length < 2) return { latest: blocks[0] || null, previous: null, lastYear: null };
  const latest = blocks[blocks.length - 1];
  const previous = blocks[blocks.length - 2];
  const lastYear = blocks.find((b) => b.to.y === latest.to.y - 1 && b.to.m === latest.to.m) || null;
  return { latest, previous, lastYear };
}

export function monthCost(block, tariff, prices, kwhBeforeInYear) {
  if (!block || !block.valid) return null;
  const kwh = block.kwh;
  let cheapFt = prices.a1;
  let marketFt = prices.a1Market;
  let cap = ANNUAL_LIMIT;
  if (tariff === "A2") {
    cheapFt = (prices.a2Peak + prices.a2Valley) / 2;
    marketFt = prices.a2Market;
  } else if (tariff === "B") {
    cheapFt = prices.b;
    marketFt = prices.bMarket;
  } else if (tariff === "H") {
    const heat = isHeatingSeason(block.to.m, block.to.d);
    if (heat && block.to.m !== 10 && block.to.m !== 4) {
      return { kwh, cheapKwh: kwh, marketKwh: 0, ft: kwh * prices.hHeat, cheapFt: prices.hHeat, marketFt: prices.hMarket, capped: false };
    }
    cheapFt = prices.hOff;
    marketFt = prices.hMarket;
  } else if (tariff === "GEO") {
    return { kwh, cheapKwh: kwh, marketKwh: 0, ft: kwh * prices.geo, cheapFt: prices.geo, marketFt: prices.geo, capped: false };
  }
  const before = Math.max(0, kwhBeforeInYear || 0);
  const room = Math.max(0, cap - before);
  const cheapKwh = Math.min(kwh, room);
  const marketKwh = Math.max(0, kwh - cheapKwh);
  return {
    kwh,
    cheapKwh,
    marketKwh,
    ft: cheapKwh * cheapFt + marketKwh * marketFt,
    cheapFt,
    marketFt,
    capped: true,
  };
}

export function kwhBeforeBlock(readings, block, yearStart) {
  if (!block) return 0;
  const blocks = consumptionBlocks(readings).filter((b) => b.valid);
  let sum = 0;
  for (const item of blocks) {
    if (dateKey(item.to) >= dateKey(block.to)) break;
    const clipped = clipBlock(item, yearStart, block.to);
    if (clipped) sum += clipped.kwh;
  }
  return sum;
}

const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

export function monthName(m) {
  return MONTHS[m - 1] || "";
}

export function readingLabel(r) {
  return `${r.y}. ${monthName(r.m)} ${r.d}.`;
}

export function defaultState() {
  return {
    version: 1,
    profile: { name: "Antal" },
    settings: {
      tariff: "A1",
      area: "ELMU",
      solar: false,
      prices: pricesForArea("ELMU"),
      pricesCustom: false,
    },
    appliances: [],
    readings: [],
  };
}

export function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const name = typeof raw.profile?.name === "string" && raw.profile.name.trim()
    ? raw.profile.name.trim().slice(0, 40)
    : base.profile.name;
  const tariff = TARIFFS.some((t) => t.id === raw.settings?.tariff) ? raw.settings.tariff : "A1";
  const area = AREAS.some((a) => a.id === raw.settings?.area) ? raw.settings.area : "ELMU";
  const preset = pricesForArea(area);
  const incoming = raw.settings?.prices || {};
  const prices = { ...preset };
  for (const key of Object.keys(preset)) {
    const value = Number(incoming[key]);
    if (Number.isFinite(value) && value >= 0 && value < 100000) prices[key] = value;
  }
  const appliances = Array.isArray(raw.appliances) ? raw.appliances.slice(0, 100).map(normalizeAppliance).filter(Boolean) : [];
  const readings = Array.isArray(raw.readings) ? raw.readings.slice(0, 240).map(normalizeReading).filter(Boolean) : [];
  return {
    version: 1,
    profile: { name },
    settings: {
      tariff,
      area,
      solar: Boolean(raw.settings?.solar),
      prices,
      pricesCustom: Boolean(raw.settings?.pricesCustom),
    },
    appliances,
    readings,
  };
}

function normalizeAppliance(item) {
  if (!item || typeof item.name !== "string" || !item.name.trim()) return null;
  const mode = item.mode === "cycle" || item.mode === "daily" || item.mode === "power" ? item.mode : "power";
  return {
    id: String(item.id || `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    presetId: item.presetId ? String(item.presetId) : "",
    name: item.name.trim().slice(0, 60),
    mode,
    watts: clamp(Number(item.watts) || 0, 0, 20000),
    hoursPerDay: clamp(Number(item.hoursPerDay) || 0, 0, 24),
    kwhPerCycle: clamp(Number(item.kwhPerCycle) || 0, 0, 50),
    cyclesPerWeek: clamp(Number(item.cyclesPerWeek) || 0, 0, 30),
    kwhPerDay: clamp(Number(item.kwhPerDay) || 0, 0, 200),
    hint: typeof item.hint === "string" ? item.hint.slice(0, 180) : "",
  };
}

function normalizeReading(item) {
  const y = Number(item?.y);
  const m = Number(item?.m);
  const d = Number(item?.d);
  const kwh = Number(item?.kwh);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return null;
  if (!Number.isInteger(m) || m < 1 || m > 12) return null;
  if (!Number.isInteger(d) || d < 1 || d > 31) return null;
  if (!Number.isFinite(kwh) || kwh < 0 || kwh > 10000000) return null;
  return {
    id: String(item.id || `r-${y}-${m}-${d}`),
    y, m, d,
    kwh: Math.round(kwh * 10) / 10,
    breakBefore: Boolean(item.breakBefore),
  };
}

export function exportPayload(state) {
  return {
    app: APP_NAME,
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Ez a fájl nem olvasható. JSON fájl kell, amit ez az app mentett.");
  }
  if (!parsed || !KNOWN_APP_NAMES.has(parsed.app) || !parsed.data) {
    throw new Error("Ez a fájl nem Villanyszámla mentés. Olyan fájlt nyiss meg, amit a Mentés gomb készített.");
  }
  return normalizeState(parsed.data);
}

export function hasReadingForMonth(readings, y, m) {
  return readings.some((r) => r.y === y && r.m === m);
}

export function baseFee(tariff, prices) {
  if (tariff === "B" || tariff === "GEO") return prices.baseB;
  return prices.baseA;
}

export function priceFields(tariff) {
  if (tariff === "A2") {
    return [
      { key: "a2Peak", label: "Csúcsidő ára", unit: "Ft/kWh" },
      { key: "a2Valley", label: "Völgyidő ára", unit: "Ft/kWh" },
      { key: "a2Market", label: "Keret fölötti ár", unit: "Ft/kWh" },
      { key: "baseA", label: "Havi alapdíj", unit: "Ft" },
    ];
  }
  if (tariff === "B") {
    return [
      { key: "b", label: "Éjszakai ár, kereten belül", unit: "Ft/kWh" },
      { key: "bMarket", label: "Keret fölötti éjszakai ár", unit: "Ft/kWh" },
      { key: "baseB", label: "Havi alapdíj", unit: "Ft" },
    ];
  }
  if (tariff === "H") {
    return [
      { key: "hHeat", label: "Fűtési idény ára", unit: "Ft/kWh" },
      { key: "hOff", label: "Fűtési idényen kívüli ár", unit: "Ft/kWh" },
      { key: "hMarket", label: "Keret fölötti ár, idényen kívül", unit: "Ft/kWh" },
      { key: "baseA", label: "Havi alapdíj", unit: "Ft" },
    ];
  }
  if (tariff === "GEO") {
    return [
      { key: "geo", label: "GEO ár", unit: "Ft/kWh" },
      { key: "baseB", label: "Havi alapdíj", unit: "Ft" },
    ];
  }
  return [
    { key: "a1", label: "Kedvezményes ár", unit: "Ft/kWh" },
    { key: "a1Market", label: "Keret fölötti ár", unit: "Ft/kWh" },
    { key: "baseA", label: "Havi alapdíj", unit: "Ft" },
  ];
}

export function sourceNote(tariff) {
  const common = `Listaárak ellenőrzése: ${PRICE_AS_OF_HU}. Forrás: MVM Next lakossági árlista (A1 és B végár, áfával), és az MVM Next tájékoztatója a keret fölötti árról. A keret évi ${fmtInt(ANNUAL_LIMIT)} kWh, augusztus 1-től július 31-ig, mérőnként külön.`;
  if (tariff === "A2") {
    return `${common} Az A2 végár becslés: az üzletszabályzat 2025. augusztus 1-jei energiadíja, plusz az A1 árból kiolvasható többi díj. A pontos szám a saját számládon van. Hétköznap télen 6–22 a csúcs, nyáron 7–23. Hétvégén egész nap völgy. Ünnepnapon is völgy, azt az app nem figyeli.`;
  }
  if (tariff === "H") {
    return `${common} A H fűtési ár kiindulása a terület B ára, mert fűtési idényben (október 15. – április 15.) a H nem lehet ennél drágább, és a keret ilyenkor nem vonatkozik rá. Fűtési idényen kívül az A1 árat tettük be. Írd át, ha a számlád mást mutat.`;
  }
  if (tariff === "GEO") {
    return `${common} A GEO ár az ELMŰ-s lakossági B alap 108,4%-a, az üzletszabályzat szerint. Csak ELMŰ és ÉMÁSZ, és csak régi szerződés. 2021. szeptember 1. óta újat nem kötnek. A GEO fogyasztásra nincs 2523-as keret.`;
  }
  if (tariff === "B") {
    return `${common} A B ár csak a külön, vezérelt mérőre jár. A szolgáltató naponta kb. 8 órára kapcsolja. A rendes mérőnek saját kerete van, az éjszakainak is.`;
  }
  return `${common} A1 tarifán az ár egész nap ugyanannyi. Az okosmérő három napszakot már mérhet (6–17, 17–22, 22–6), de a díj ezekben egyelőre nem tér el. Ha a számlád más összeget mutat, írd át.`;
}
