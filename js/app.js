import {
  ANNUAL_LIMIT,
  AREAS,
  DEVICES,
  PRESETS,
  TARIFFS,
  TIPS,
  activeUnitPrice,
  appliancePeriods,
  baseFee,
  budapestDate,
  budapestParts,
  consumptionBlocks,
  dayDiff,
  defaultState,
  explain,
  exportPayload,
  fmt1,
  fmtFtShort,
  fmtInt,
  fmtKwh,
  fmt3,
  hasReadingForMonth,
  hourNote,
  kwhBeforeBlock,
  latestBlock,
  limitReport,
  monthCost,
  monthName,
  normalizeState,
  parseBackup,
  previousComparable,
  priceFields,
  pricesForArea,
  readingLabel,
  sortReadings,
  sourceNote,
  stepValue,
} from "./logic.js";

const STORAGE_KEY = "aramseged-v1";
const VIEWS = ["home", "mikor", "kalkulator", "naplo", "tippek", "beallitasok"];
const IN_MONTH = {
  1: "januárban", 2: "februárban", 3: "márciusban", 4: "áprilisban",
  5: "májusban", 6: "júniusban", 7: "júliusban", 8: "augusztusban",
  9: "szeptemberben", 10: "októberben", 11: "novemberben", 12: "decemberben",
};
const SHORT_MONTH = ["jan", "feb", "már", "ápr", "máj", "jún", "júl", "aug", "szep", "okt", "nov", "dec"];

const params = new URLSearchParams(location.search);
const fixedNow = parseFixedNow(params.get("ido"));

const ui = {
  view: "home",
  device: "mosas",
  pickedHour: null,
  calc: null,
  pad: "",
  padMonth: null,
  priceKey: null,
  pricePad: "",
  modal: null,
  flash: "",
  forceBig: false,
};

let state = loadState();

function parseFixedNow(value) {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  return budapestDate(Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5] || 0));
}

function now() {
  return fixedNow ? new Date(fixedNow.getTime()) : new Date();
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function helloText() {
  const name = state.profile.name.trim() || "Antal";
  return `Szia, ${name}!`;
}

function chipFor(level) {
  if (level === "good") return "Jó idő";
  if (level === "bad") return "Inkább máskor";
  return "Lehet";
}

function settings() {
  return state.settings;
}

function prices() {
  return settings().prices;
}

function go(view, keepFlash = false) {
  if (!VIEWS.includes(view)) view = "home";
  if (!keepFlash) ui.flash = "";
  ui.view = view;
  render(true);
  if (location.hash !== `#${view}`) location.hash = view;
}

function render(resetScroll) {
  try {
  ui.view = VIEWS.includes(ui.view) ? ui.view : "home";
  document.getElementById("hello").textContent = helloText();
  document.querySelectorAll("[data-go]").forEach((button) => {
    if (button.dataset.go === ui.view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const html = `${flashHtml()}${viewHtml()}<p class="fine">Tájékoztató, nem hivatalos számla. Az árat a saját számládon ellenőrizd.</p>`;
  document.getElementById("tartalom").innerHTML = html;
  if (resetScroll) {
    window.scrollTo(0, 0);
    document.getElementById("tartalom").focus({ preventScroll: true });
  }
  } catch (error) {
    console.error("RENDER", error && error.stack ? error.stack : error);
  }
}

function flashHtml() {
  if (!ui.flash) return "";
  const text = ui.flash;
  return `<p class="flash" role="status">${esc(text)}</p>`;
}

function viewHtml() {
  if (ui.view === "mikor") return mikorHtml();
  if (ui.view === "kalkulator") return ui.calc ? calcDetailHtml() : calcListHtml();
  if (ui.view === "naplo") return naploHtml();
  if (ui.view === "tippek") return tippekHtml();
  if (ui.view === "beallitasok") return settingsHtml();
  return homeHtml();
}

function homeHtml() {
  const info = explain({
    tariff: settings().tariff,
    solar: settings().solar,
    device: "mosas",
    date: now(),
    prices: prices(),
    area: settings().area,
  });
  return `<div class="stack">
    ${answerCard(info)}
    <button type="button" class="btn btn-ghost" data-go="mikor">Napi sáv, más gépek</button>
    ${reminderHtml()}
    ${limitCard(limitReport(state.readings, now(), settings().tariff))}
    <p class="fine">${esc(tariffLine())}</p>
  </div>`;
}

function answerCard(info) {
  return `<section class="card answer ${info.level}">
    <p class="chip">${chipFor(info.level)}</p>
    <h1>${esc(info.title)}</h1>
    <p>${esc(info.text)}</p>
  </section>`;
}

function reminderHtml() {
  const parts = budapestParts(now());
  if (hasReadingForMonth(state.readings, parts.year, parts.month)) return "";
  const extra = state.readings.length
    ? "<p>Két szám különbsége a fogyasztás. Írd fel, ami az órán áll.</p>"
    : "<p>Az első szám csak a kiindulás. A következő felíráskor meglátod, mennyit fogyasztottál.</p>";
  return `<section class="card warn-box">
    <h2>Ebben a hónapban még nem írtad fel a villanyórát.</h2>
    ${extra}
    <button type="button" class="btn btn-primary" data-go="naplo">Felírom az óraállást</button>
  </section>`;
}

function tariffLine() {
  const area = AREAS.find((item) => item.id === settings().area);
  const solar = settings().solar ? "Van napelem." : "Nincs napelem.";
  const name = TARIFFS.find((item) => item.id === settings().tariff)?.name || "A1";
  return `${name}. ${area ? area.name : ""}. ${solar}`;
}

function mikorHtml() {
  const info = explain({
    tariff: settings().tariff,
    solar: settings().solar,
    device: ui.device,
    date: now(),
    prices: prices(),
  });
  const picked = ui.pickedHour == null ? info.parts.hour : ui.pickedHour;
  const hour = info.hours[picked];
  const note = hourNote({
    level: hour.level,
    tariff: settings().tariff,
    ft: hour.ft,
    solar: settings().solar,
    hour: picked,
    month: info.parts.month,
  });
  const buttons = DEVICES.map((device) => `
    <button type="button" class="btn choice" data-device="${device.id}" aria-pressed="${device.id === ui.device}">
      ${esc(device.name)}
    </button>`).join("");
  const cells = info.hours.map((item) => `
    <button type="button" class="hour ${item.level} ${item.h === info.parts.hour ? "now" : ""} ${item.h === picked ? "picked" : ""}"
      data-hour="${item.h}"
      aria-pressed="${item.h === picked}"
      aria-label="${item.h} óra. ${esc(hourNote({
        level: item.level, tariff: settings().tariff, ft: item.ft, solar: settings().solar, hour: item.h, month: info.parts.month,
      }))}">
      ${item.h}
    </button>`).join("");
  return `<div class="stack">
    <h1>Mikor a legolcsóbb?</h1>
    <div class="choice-grid" role="group" aria-label="Melyik gépről van szó?">${buttons}</div>
    ${answerCard(info)}
    <section class="card">
      <h2>A nap 24 órája</h2>
      <p>Most ${info.parts.hour} óra van. A vastag keret a mostani óra. Koppints egy másik órára, ha azt néznéd meg.</p>
      <div class="hours" role="group" aria-label="Órák">${cells}</div>
      <p class="legend"><strong>${picked} óra:</strong> ${esc(note)}</p>
      <p class="fine">${esc(info.legend)}</p>
    </section>
    ${zoneNote()}
  </div>`;
}

function zoneNote() {
  if (settings().tariff !== "A1" && !settings().solar) return "";
  return `<section class="card">
    <h2>Őszintén a mai árról</h2>
    <p>A legtöbb lakásban A1 tarifa van. Ott a kilowattóra ára egész nap ugyanannyi, hiába van már okosmérő. A három napszak (nappal 6–17, esti csúcs 17–22, éjjel 22–6) a szabályban megvan, de a díj egyelőre nem tér el.</p>
    <p>A szín ezért A1-en nem forintot mutat, hanem azt, mikor könnyebb a hálózatnak. Délben sok a napelemes áram az országban. Este 5 és 10 között mindenki egyszerre fogyaszt.</p>
    ${settings().solar ? "<p>Nálad a napelem miatt a déli óra a saját fogyasztásra a legjobb. Amit akkor elhasználsz, azt nem kell megvenned.</p>" : ""}
  </section>`;
}

function overLimit() {
  return limitReport(state.readings, now(), settings().tariff).status === "over";
}

function calcListHtml() {
  const items = state.appliances;
  const total = items.reduce((sum, item) => sum + monthFt(item).primary, 0);
  const saved = items.length ? `<section class="card">
      <h2>A gépeim</h2>
      <p class="figure">${fmtInt(total)} <span>Ft / hónap, összesen</span></p>
      <p class="fine">${esc(priceExplain())} Az alapdíj nincs benne. A lakás teljes számlája ettől eltérhet.</p>
      <div class="stack">${items.map(savedRow).join("")}</div>
    </section>` : `<section class="card"><h2>A gépeim</h2><p>Még nincs mentett géped. Válassz egyet alul, nézd meg az árát, és ha kéred, megjegyzem.</p></section>`;
  const presets = PRESETS.map((preset) => `
    <button type="button" class="btn preset" data-preset="${preset.id}">
      ${esc(preset.name)}
      <small>${esc(preset.hint || "")}</small>
    </button>`).join("");
  return `<div class="stack">
    <h1>Készülék-kalkulátor</h1>
    ${saved}
    <h2>Melyik gépet nézzük?</h2>
    <div class="preset-grid">${presets}</div>
  </div>`;
}

function savedRow(item) {
  const money = monthFt(item);
  return `<article class="saved">
    <button type="button" class="btn btn-ghost saved-open" data-saved="${esc(item.id)}">
      <span>${esc(item.name)}</span>
      <span class="fine">${esc(scheduleText(item))}</span>
      <strong>kb. ${fmtInt(money.primary)} Ft / hónap</strong>
    </button>
    <button type="button" class="btn btn-ghost" data-delete="${esc(item.id)}" aria-label="${esc(item.name)} törlése">Törlöm</button>
  </article>`;
}

function scheduleText(item) {
  if (item.mode === "cycle") return `hetente ${fmtInt(item.cyclesPerWeek)} alkalom, egy alkalom ${fmtKwh(item.kwhPerCycle)} kWh`;
  if (item.mode === "daily") return `naponta ${fmtKwh(item.kwhPerDay)} kWh`;
  return `${fmtInt(item.watts)} watt, naponta ${fmt1(item.hoursPerDay)} óra`;
}

function monthFt(item) {
  const usage = appliancePeriods(item);
  const tariff = settings().tariff;
  const p = prices();
  if (tariff === "A2" && !overLimit()) {
    return {
      primary: item.mode === "daily" ? usage.month * ((p.a2Peak + p.a2Valley) / 2) : usage.month * p.a2Valley,
      peak: usage.month * p.a2Peak,
      valley: usage.month * p.a2Valley,
      split: true,
      usage,
    };
  }
  const unit = activeUnitPrice(tariff, p, { overLimit: overLimit(), date: now() });
  return { primary: usage.month * unit.ft, unit, split: false, usage };
}

function priceExplain() {
  const tariff = settings().tariff;
  if (tariff === "A2" && overLimit()) return "A keret fölötti árral számolok, mert a napló szerint az éves keret felé mész.";
  if (tariff === "A2") return "A2 tarifán az olcsóbb, völgyidős árat veszem, ha a gép időzíthető. A hűtőnél a csúcs és a völgy átlagát.";
  if (overLimit()) return "A drágább, keret fölötti árral számolok, mert a napló szerint az éves keret felé mész.";
  if (tariff === "H") return "A mai idény árával számolok.";
  if (tariff === "B") return "Az éjszakai B árral számolok. Ez csak a külön mérőn lévő gépre igaz.";
  if (tariff === "GEO") return "A GEO árával számolok.";
  return "A kedvezményes árral számolok. A napló szólnia fog, ha a keret felé mész.";
}

function calcDetailHtml() {
  const item = ui.calc;
  const usage = appliancePeriods(item);
  const money = detailMoney(item, usage);
  return `<div class="stack">
    <button type="button" class="btn btn-ghost" data-calc-close>Vissza a gépekhez</button>
    <section class="card">
      <h1>${esc(item.name)}</h1>
      ${item.hint ? `<p>${esc(item.hint)}</p>` : ""}
      ${steppersHtml(item)}
    </section>
    <section class="card answer good">
      <h2>Mennyibe kerül?</h2>
      ${money}
    </section>
    <button type="button" class="btn btn-primary" data-calc-save>${item.id ? "Mentem a változást" : "Megjegyzem a listámra"}</button>
    ${item.id ? `<button type="button" class="btn btn-ghost" data-delete="${esc(item.id)}">Törlöm a listáról</button>` : ""}
  </div>`;
}

function steppersHtml(item) {
  if (item.mode === "cycle") {
    return `${oneStepper("kwhPerCycle", "kWh egy alkalommal", fmtKwh(item.kwhPerCycle), "Kevesebb egy alkalommal", "Több egy alkalommal")}
      ${oneStepper("cyclesPerWeek", "alkalom hetente", fmtInt(item.cyclesPerWeek), "Kevesebb alkalom", "Több alkalom")}`;
  }
  if (item.mode === "daily") {
    return oneStepper("kwhPerDay", "kWh naponta", fmtKwh(item.kwhPerDay), "Kevesebb naponta", "Több naponta");
  }
  return `${oneStepper("watts", "watt", fmtInt(item.watts), "Kisebb teljesítmény", "Nagyobb teljesítmény")}
    ${oneStepper("hoursPerDay", "óra naponta", fmt1(item.hoursPerDay), "Kevesebb óra", "Több óra")}`;
}

function oneStepper(key, unit, shown, lessLabel, moreLabel) {
  return `<div class="stepper">
    <button type="button" data-step="${key}" data-dir="-1" aria-label="${esc(lessLabel)}">−</button>
    <p><strong>${shown}</strong><span>${esc(unit)}</span></p>
    <button type="button" data-step="${key}" data-dir="1" aria-label="${esc(moreLabel)}">+</button>
  </div>`;
}

function detailMoney(item, usage) {
  const tariff = settings().tariff;
  const p = prices();
  const lines = `
    <p>Egy nap: <strong>${fmtKwh(usage.day)} kWh</strong></p>
    <p>Egy hónap, 30 nap: <strong>${fmtKwh(usage.month)} kWh</strong></p>
    <p>Egy év, 365 nap: <strong>${fmtKwh(usage.year)} kWh</strong></p>`;
  if (tariff === "A2" && !overLimit()) {
    const valley = usage.month * p.a2Valley;
    const peak = usage.month * p.a2Peak;
    if (item.mode === "daily") {
      const avg = (valley + peak) / 2;
      return `<p class="figure">${fmtInt(avg)} <span>Ft / hónap</span></p>
        <p>A csúcs és a völgy átlagával, mert ez a gép egész nap megy. Csak csúcsban kb. ${fmtInt(peak)} Ft, csak völgyben kb. ${fmtInt(valley)} Ft lenne egy hónapban.</p>
        ${lines}`;
    }
    return `<p class="figure">${fmtInt(valley)} <span>Ft / hónap, völgyidőben</span></p>
      <p>Ha mindig csúcsidőben menne: kb. ${fmtInt(peak)} Ft egy hónapban. Völgyidő éjjel van, és hétvégén egész nap.</p>
      ${lines}
      <p class="fine">Csúcs kb. ${fmtFtShort(p.a2Peak)}, völgy kb. ${fmtFtShort(p.a2Valley)}. Az A2 végár becslés, a számládon ellenőrizd.</p>`;
  }
  const unit = activeUnitPrice(tariff, p, { overLimit: overLimit(), date: now() });
  const day = usage.day * unit.ft;
  const month = usage.month * unit.ft;
  const year = usage.year * unit.ft;
  return `<p class="figure">${fmtInt(month)} <span>Ft / hónap</span></p>
    <p>Egy nap kb. ${fmtInt(day)} Ft. Egy év kb. ${fmtInt(year)} Ft.</p>
    ${lines}
    <p class="fine">${esc(priceExplain())} Most ${fmtFtShort(unit.ft)} / kWh.</p>`;
}

function naploHtml() {
  ensurePadMonth();
  const { y, m } = ui.padMonth;
  const existing = state.readings.find((item) => item.y === y && item.m === m);
  const parts = budapestParts(now());
  const atCurrent = y === parts.year && m === parts.month;
  const prev = previousOf(y, m);
  const blocks = consumptionBlocks(state.readings);
  return `<div class="stack">
    <h1>Villanyóra-napló</h1>
    ${latestSentence()}
    <section class="card">
      <h2>Mennyi áll az órán?</h2>
      <p>A villanyórán lévő számot írd be. Nem a különbséget: magát a számot, ami az órán nő.</p>
      ${numberField("meter-input", "meter", ui.pad, "Óraállás kilowattórában")}
      ${padHtml("meter")}
      <div class="stepper" style="margin-top:0.9rem">
        <button type="button" data-month="-1" aria-label="Előző hónap">−</button>
        <p><strong>${y}. ${esc(monthName(m))}</strong><span>${existing ? "Erre a hónapra már van szám. Ha hibás, írd át." : "Erre a hónapra még nincs szám."}</span></p>
        <button type="button" data-month="1" aria-label="Következő hónap" ${atCurrent ? "disabled" : ""}>+</button>
      </div>
      ${prev ? `<p class="fine">Előző felírás: ${esc(readingLabel(prev))}, ${fmtKwh(prev.kwh)} kWh.</p>` : `<p class="fine">Ez lesz az első felírás. Még nem látszik belőle a fogyasztás.</p>`}
      <button type="button" class="btn btn-primary" data-save-reading>Mentem ezt a számot</button>
    </section>
    ${chartCard(blocks)}
    ${compareCard()}
    ${limitCard(limitReport(state.readings, now(), settings().tariff))}
    <p class="fine">${esc(diaryTariffNote())}</p>
  </div>`;
}

function diaryTariffNote() {
  if (settings().tariff === "B") return "A rendes és az éjszakai mérőnek külön kerete van. Egy naplóba egy mérő számait írd. Ne keverd a két órát.";
  if (settings().tariff === "H") return "A H-mérő és a rendes mérő külön szám. Ebbe a naplóba csak az egyiket írd.";
  return "Egy mérő egy napló. Ha két órátok van, ne add össze a számokat.";
}

function ensurePadMonth() {
  if (ui.padMonth) return;
  const parts = budapestParts(now());
  setPadMonth(parts.year, parts.month);
}

function setPadMonth(y, m) {
  const parts = budapestParts(now());
  if (y > parts.year || (y === parts.year && m > parts.month)) {
    y = parts.year;
    m = parts.month;
  }
  ui.padMonth = { y, m };
  const existing = state.readings.find((item) => item.y === y && item.m === m);
  ui.pad = existing ? toPad(existing.kwh, 1) : "";
}

function previousOf(y, m) {
  const d = dayFor(y, m);
  return sortReadings(state.readings.filter((item) => !(item.y === y && item.m === m)))
    .filter((item) => item.y * 10000 + item.m * 100 + item.d < y * 10000 + m * 100 + d)
    .pop() || null;
}

function dayFor(y, m) {
  const parts = budapestParts(now());
  if (y === parts.year && m === parts.month) return parts.day;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function numberField(id, kind, pad, label) {
  return `<label class="sr-only" for="${id}">${esc(label)}</label>
    <input id="${id}" class="meter-read" inputmode="decimal" enterkeyhint="done" autocomplete="off" autocapitalize="off" spellcheck="false" data-pad-input="${kind}" value="${esc(pad)}" placeholder="–" aria-live="polite">`;
}

function sanitizePad(raw, maxDecimals) {
  const text = String(raw).replace(/\s/g, "").replace(/\./g, ",").replace(/[^\d,]/g, "");
  const comma = text.indexOf(",");
  const whole = (comma === -1 ? text : text.slice(0, comma)).slice(0, 7);
  if (comma === -1 || !maxDecimals) return whole;
  return `${whole},${text.slice(comma + 1).replace(/,/g, "").slice(0, maxDecimals)}`;
}

function showPad(pad) {
  if (!pad) return "–";
  const [whole, dec] = pad.split(",");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return dec != null ? `${grouped},${dec}` : grouped;
}

function toPad(n, decimals) {
  const text = decimals >= 3 ? fmt3(n) : fmtKwh(n);
  return text.replace(/\s/g, "").replace(".", ",");
}

function padHtml(kind) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"];
  return `<div class="pad" data-pad="${kind}">${keys.map((key) => {
    const label = key === "back" ? "Törlés" : key === "," ? "tizedesvessző" : key;
    const face = key === "back" ? "⌫" : key === "," ? "," : key;
    return `<button type="button" data-key="${key}" aria-label="${label}">${face}</button>`;
  }).join("")}
    <button type="button" data-key="c" style="grid-column: 1 / -1">Törlöm az egészet</button>
  </div>`;
}

function latestSentence() {
  const block = latestBlock(state.readings);
  if (!block) return "";
  return `<section class="card">
    <h2>${esc(IN_MONTH[block.to.m] || "Ebben a szakaszban")} ${fmtKwh(block.kwh)} kWh</h2>
    <p>${esc(readingLabel(block.from))} és ${esc(readingLabel(block.to))} között. Ez naponta kb. ${fmtKwh(block.kwh / block.days)} kWh.</p>
  </section>`;
}

function chartCard(blocks) {
  const valid = blocks.filter((block) => block.valid).slice(-12);
  if (!valid.length) {
    return `<section class="card"><h2>Havi fogyasztás</h2><p>Még nincs két óraállás. Az első csak a kiindulás. A következő hónapban meglátod a fogyasztást.</p></section>`;
  }
  const max = Math.max(...valid.map((block) => block.kwh), 1);
  const bars = valid.map((block, index) => {
    const height = Math.max(6, Math.round((block.kwh / max) * 100));
    const latest = index === valid.length - 1;
    return `<div class="bar ${latest ? "latest" : ""}">
      <span class="bar-value">${fmtInt(block.kwh)}</span>
      <span class="bar-track"><span class="bar-fill" style="height:${height}%"></span></span>
      <span class="bar-label">${SHORT_MONTH[block.to.m - 1]}<br>${block.to.y}</span>
    </div>`;
  }).join("");
  return `<section class="card">
    <h2>Havi fogyasztás</h2>
    <div class="chart" role="img" aria-label="Az utóbbi felírások fogyasztása kilowattórában">${bars}</div>
    <ul class="sr-only">${valid.map((block) => `<li>${esc(readingLabel(block.to))}: ${fmtKwh(block.kwh)} kWh</li>`).join("")}</ul>
  </section>`;
}

function compareCard() {
  const { latest, previous, lastYear } = previousComparable(state.readings);
  if (!latest) return "";
  const lines = [];
  if (previous) {
    const diff = latest.kwh - previous.kwh;
    if (Math.abs(diff) < 1) lines.push("Ez körülbelül annyi, mint az előző felírás.");
    else if (diff > 0) lines.push(`Ez ${fmtKwh(diff)} kWh-val több, mint az előző felírás (${fmtKwh(previous.kwh)} kWh).`);
    else lines.push(`Ez ${fmtKwh(-diff)} kWh-val kevesebb, mint az előző felírás (${fmtKwh(previous.kwh)} kWh).`);
  }
  if (lastYear) {
    const diff = latest.kwh - lastYear.kwh;
    const way = diff > 1 ? `${fmtKwh(diff)} kWh-val több` : diff < -1 ? `${fmtKwh(-diff)} kWh-val kevesebb` : "nagyjából ugyanannyi";
    lines.push(`Tavaly ${IN_MONTH[latest.to.m]} ${fmtKwh(lastYear.kwh)} kWh volt. Most ${way}.`);
  } else {
    lines.push("Tavalyi ugyanilyen hónap még nincs felírva.");
  }
  const report = limitReport(state.readings, now(), settings().tariff);
  const before = kwhBeforeBlock(state.readings, latest, report.year.start);
  const cost = monthCost(latest, settings().tariff, prices(), before);
  let costText = "";
  if (cost) {
    costText = `<p>Becsült áramdíj erre a szakaszra: <strong>${fmtInt(cost.ft)} Ft</strong>.</p>`;
    if (cost.marketKwh > 0) costText += `<p>Ebből ${fmtKwh(cost.marketKwh)} kWh már a drágább áron van.</p>`;
    else if (cost.capped) costText += "<p>Ez a szakasz még a kedvezményes árban fér el.</p>";
    if (settings().tariff === "A2") costText += "<p class=\"fine\">A2-nél a hónapot a csúcs és a völgy átlagával becsülöm, mert az óraállás nem mutatja, mikor ment el az áram.</p>";
    costText += `<p class="fine">A havi alapdíj ehhez jön: kb. ${fmtFtShort(baseFee(settings().tariff, prices()))}.</p>`;
  }
  return `<section class="card"><h2>Összehasonlítás</h2>${lines.map((line) => `<p>${esc(line)}</p>`).join("")}${costText}</section>`;
}

function limitCard(report) {
  if (!report.capApplies) {
    const text = report.status === "nocap"
      ? "Ezen a tarifán a lakossági fogyasztás kedvezményes áron megy, nincs 2 523 kWh-s keret. Új GEO szerződést 2021. szeptember 1. óta nem kötnek."
      : "Fűtési idényben (október 15. – április 15.) a H-mérő fogyasztása nem eszik a 2 523-as keretből. Fűtési idényen kívül igen. Ez a napló egy mérőre szól.";
    return `<section class="card"><h2>Éves keret</h2><p>${text}</p><p class="fine">${esc(report.year.label)}</p></section>`;
  }
  if (report.status === "unknown") {
    return `<section class="card">
      <h2>Éves keret</h2>
      <p>A kedvezményes keret <strong>${fmtInt(ANNUAL_LIMIT)} kWh</strong> egy mérőre. ${esc(report.year.label)}</p>
      <p>Két felírás után megmondom, ebbe a tempóba beleférsz-e. Egy nagyobb téli hónap még nem jelenti, hogy az egész év drágább áron megy.</p>
    </section>`;
  }
  const pct = Math.max(4, Math.min(100, Math.round((report.projectedKwh / ANNUAL_LIMIT) * 100)));
  const penalty = overPenalty();
  const extraFt = report.overKwh * penalty;
  let box = "ok-box";
  let klass = "";
  let title = "Ebben a tempóban beleférsz";
  let text = `Ha minden nap olyan lenne, mint a felírt ${fmtInt(report.knownDays)} nap, az év végére kb. ${fmtInt(report.projectedKwh)} kWh lenne. A keret ${fmtInt(ANNUAL_LIMIT)} kWh.`;
  if (report.status === "over") {
    box = "warn-box";
    klass = "over";
    title = "Figyelem: így túllépheted a keretet";
    text = `Ebben a tempóban kb. ${fmtInt(report.projectedKwh)} kWh lenne az éved. A keret ${fmtInt(ANNUAL_LIMIT)} kWh. A fölötte lévő rész kb. ${fmtInt(report.overKwh)} kWh, évente nagyjából ${fmtInt(extraFt)} Ft-tal több, mint ha minden a kedvezményes áron menne.`;
  } else if (report.status === "close") {
    box = "close-box";
    klass = "close";
    title = "Közel a keret";
    text = `Ebben a tempóban kb. ${fmtInt(report.projectedKwh)} kWh lenne. A keret ${fmtInt(ANNUAL_LIMIT)} kWh. Még van hely, de a nagy gépeken múlik.`;
  }
  return `<section class="card ${box}">
    <h2>${title}</h2>
    <p>Felírt fogyasztás ebben a rezsis évben: <strong>${fmtKwh(report.knownKwh)} kWh</strong>. A sáv a tempót mutatja, nem csak az eddig elfogyott részt.</p>
    <div class="meter ${klass}" role="img" aria-label="Várható éves fogyasztás a kerethez képest, ${pct} százalék"><span style="width:${pct}%"></span></div>
    <p>${text}</p>
    <p class="fine">${esc(report.year.label)} A becslés a felírt napok tempójából van. A számla az egész év alapján rendeződik.</p>
  </section>`;
}

function overPenalty() {
  const p = prices();
  if (settings().tariff === "B") return p.bMarket - p.b;
  if (settings().tariff === "A2") return p.a2Market - ((p.a2Peak + p.a2Valley) / 2);
  return p.a1Market - p.a1;
}

function tippekHtml() {
  const cards = TIPS.map((tip) => `<section class="card"><h2>${esc(tip.title)}</h2><p>${esc(tip.text)}</p></section>`).join("");
  return `<div class="stack">
    <h1>Tippek</h1>
    <p>Röviden, a mindennapi használathoz. Nem kell mindet egyszerre megcsinálni.</p>
    ${cards}
    <p class="fine">Forrás: MVM Next lakossági tájékoztató és üzletszabályzat, a 10/2024. MEKH rendelet három napszaka, és a 2026. december 10-i Energiatudat-videó (Gulyás Levente: Miért kell közel 1 millió új okosmérő Magyarországra 2030-ig). Az okosmérő egy műszer. Magától nem drágítja az áramot.</p>
  </div>`;
}

function settingsHtml() {
  const tariffButtons = TARIFFS.map((tariff) => `
    <button type="button" class="btn choice" data-tariff="${tariff.id}" aria-pressed="${settings().tariff === tariff.id}">
      ${esc(tariff.name)}
      <small>${esc(tariff.blurb)}</small>
    </button>`).join("");
  const areaButtons = AREAS.map((area) => `
    <button type="button" class="btn choice" data-area="${area.id}" aria-pressed="${settings().area === area.id}">
      ${esc(area.name)}
    </button>`).join("");
  const geoWarn = settings().tariff === "GEO" && settings().area !== "ELMU" && settings().area !== "EMASZ"
    ? `<p class="card warn-box">A GEO tarifát csak ELMŰ és ÉMÁSZ területen kínálták, és csak régi szerződéssel.</p>` : "";
  return `<div class="stack">
    <h1>Beállítások</h1>
    <section class="card">
      <label for="name"><h2>Hogy szólítsunk?</h2></label>
      <input id="name" class="field" value="${esc(state.profile.name)}" maxlength="40" autocomplete="name" enterkeyhint="done">
    </section>
    <section class="card">
      <h2>Milyen a tarifád?</h2>
      <p>Ha nem tudod, hagyd az A1 általános tarifán. A számlán az árszabás neve látszik.</p>
      <div class="choice-grid">${tariffButtons}</div>
      ${geoWarn}
    </section>
    <section class="card">
      <h2>Melyik hálózati terület?</h2>
      <p>A számlán az elosztó neve mutatja. Ettől pár forinttal változik a kedvezményes ár.</p>
      <div class="choice-grid areas">${areaButtons}</div>
    </section>
    <section class="card">
      <h2>Van napelem a háztetőn?</h2>
      <div class="seg">
        <button type="button" data-solar="1" aria-pressed="${settings().solar}">Van</button>
        <button type="button" data-solar="0" aria-pressed="${!settings().solar}">Nincs</button>
      </div>
      <p class="fine">Ha van, a déli órákat ajánlom, mert amit akkor elhasználsz, azt nem kell a hálózatból megvenned.</p>
    </section>
    ${priceEditorHtml()}
    <section class="card">
      <h2>Adatok átvitele</h2>
      <p>Nincs fiók. Minden csak ezen a gépen van. Ha a telefont és a számítógépet is használod, ments egy fájlt, és a másikon olvasd be.</p>
      <div class="stack">
        <button type="button" class="btn btn-primary" data-export>Mentés fájlba</button>
        <label class="btn btn-ghost" for="import-file">Beolvasás fájlból</label>
        <input id="import-file" type="file" accept="application/json,.json" hidden>
      </div>
      <p class="fine">A beolvasás lecseréli az itt lévő felírásokat és gépeket.</p>
    </section>
    <section class="card">
      <h2>Képernyőre tehető</h2>
      <p>Telefonon a böngésző menüjében keresd a „Kezdőképernyőhöz adás” vagy „Telepítés” sort. Számítógépen a címsor telepítés jelét. Utána internet nélkül is nyílik, ha egyszer már megnyitottad.</p>
    </section>
  </div>`;
}

function priceEditorHtml() {
  const fields = priceFields(settings().tariff);
  if (ui.priceKey) {
    const field = fields.find((item) => item.key === ui.priceKey) || { label: "Ár", unit: "Ft" };
    return `<section class="card">
      <h2>${esc(field.label)}</h2>
      <p>Írd be a számládról. ${esc(field.unit)}.</p>
      ${numberField("price-input", "price", ui.pricePad, field.label)}
      ${padHtml("price")}
      <div class="stack" style="margin-top:0.8rem">
        <button type="button" class="btn btn-primary" data-price-save>Kész, ezt az árat használom</button>
        <button type="button" class="btn btn-ghost" data-price-cancel>Mégse</button>
      </div>
    </section>`;
  }
  const rows = fields.map((field) => `
    <button type="button" class="btn btn-ghost price-row" data-price="${field.key}">
      <span>${esc(field.label)}<small class="fine" style="display:block">${esc(field.unit)}</small></span>
      <strong>${fmt3(prices()[field.key])}</strong>
    </button>`).join("");
  return `<section class="card">
    <h2>Árak</h2>
    <p>${esc(sourceNote(settings().tariff))}</p>
    <div class="stack">${rows}</div>
    <button type="button" class="btn btn-ghost" data-reset-prices>Eredeti listaárak vissza</button>
  </section>`;
}

function pushKey(pad, key, maxDecimals) {
  if (key === "c") return "";
  if (key === "back") return pad.slice(0, -1);
  if (key === ",") {
    if (!maxDecimals || pad.includes(",")) return pad;
    return `${pad || "0"},`;
  }
  if (!/^\d$/.test(key)) return pad;
  const [whole, dec] = pad.split(",");
  if (dec != null && dec.length >= maxDecimals) return pad;
  if (dec == null && whole.length >= 7) return pad;
  if (pad === "0") return key;
  return pad + key;
}

function parsePad(pad) {
  const clean = pad.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

function onPad(kind, key) {
  if (kind === "price") ui.pricePad = pushKey(ui.pricePad, key, 3);
  else ui.pad = pushKey(ui.pad, key, 1);
  ui.flash = "";
  render(false);
}

function saveReading(forceBreak) {
  ensurePadMonth();
  const value = parsePad(ui.pad);
  if (value == null) {
    ui.flash = "Írj be egy számot. A villanyórán lévő szám kell.";
    render(false);
    return;
  }
  const rounded = Math.round(value * 10) / 10;
  const { y, m } = ui.padMonth;
  const d = dayFor(y, m);
  const prev = previousOf(y, m);
  if (prev && rounded < prev.kwh && !forceBreak) {
    openModal({
      title: "Ez kisebb, mint a múltkori szám",
      text: `A múltkori felírás ${fmtKwh(prev.kwh)} kWh volt. Ha elírtad, javítsd. Ha órát cseréltek, az új szám lehet kisebb.`,
      ok: "Óracsere volt, mégis mentem",
      cancel: "Vissza, javítom",
      onOk: () => saveReading(true),
    });
    return;
  }
  if (prev && !forceBreak && !ui.forceBig) {
    const days = Math.max(1, dayDiff(prev, { y, m, d }));
    const used = rounded - prev.kwh;
    if (used / days > 60) {
      openModal({
        title: "Ez nagyon sok áram",
        text: `A két szám között napi ${fmtKwh(used / days)} kWh jön ki. Egy elcsúszott számjegy is okozhat ilyet. Ha az órán tényleg ez áll, mentheted.`,
        ok: "Az órán ez áll, mentem",
        cancel: "Vissza, javítom",
        onOk: () => {
          ui.forceBig = true;
          saveReading(false);
        },
      });
      return;
    }
  }
  state.readings = state.readings.filter((item) => !(item.y === y && item.m === m));
  state.readings.push({
    id: `r-${y}-${m}`,
    y, m, d, kwh: rounded, breakBefore: Boolean(forceBreak),
  });
  ui.forceBig = false;
  save();
  ui.flash = `Elmentettem: ${y}. ${monthName(m)}, ${fmtKwh(rounded)} kWh.`;
  render(true);
}

function shiftMonth(dir) {
  ensurePadMonth();
  let { y, m } = ui.padMonth;
  m += dir;
  if (m < 1) { m = 12; y -= 1; }
  if (m > 12) { m = 1; y += 1; }
  if (y < 2000) return;
  setPadMonth(y, m);
  ui.flash = "";
  render(false);
}

function stepCalc(key, dir) {
  const item = ui.calc;
  if (!item) return;
  const spec = {
    hoursPerDay: [0.1, 0, 24],
    watts: [100, 0, 22000],
    cyclesPerWeek: [1, 0, 21],
    kwhPerCycle: [0.1, 0, 20],
    kwhPerDay: [0.1, 0, 80],
  }[key];
  if (!spec) return;
  item[key] = stepValue(Number(item[key]) || 0, dir * spec[0], spec[1], spec[2], spec[0]);
  render(false);
}

function saveCalc() {
  const draft = { ...ui.calc };
  if (!draft.name) return;
  if (draft.id) {
    state.appliances = state.appliances.map((item) => (item.id === draft.id ? draft : item));
  } else {
    draft.id = `a-${Date.now()}`;
    state.appliances = [...state.appliances, draft];
  }
  save();
  ui.calc = null;
  ui.flash = `${draft.name} a listádon van.`;
  render(true);
}

function deleteAppliance(id) {
  const item = state.appliances.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Törlöd: ${item.name}?`,
    text: "A listádról kikerül. A többi gépet nem bántom.",
    ok: "Igen, törlöm",
    cancel: "Mégse",
    onOk: () => {
      state.appliances = state.appliances.filter((entry) => entry.id !== id);
      if (ui.calc && ui.calc.id === id) ui.calc = null;
      save();
      ui.flash = "Töröltem.";
      render(false);
    },
  });
}

function openModal({ title, text, ok, cancel, onOk }) {
  ui.modal = { title, text, ok, cancel, onOk };
  const root = document.getElementById("modal");
  root.hidden = false;
  root.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <h2 id="modal-title">${esc(title)}</h2>
    <p>${esc(text)}</p>
    <button type="button" class="btn btn-primary" data-modal-ok>${esc(ok)}</button>
    <button type="button" class="btn btn-ghost" data-modal-cancel>${esc(cancel)}</button>
  </div>`;
  root.querySelector("[data-modal-ok]").focus();
}

function closeModal() {
  ui.modal = null;
  const root = document.getElementById("modal");
  root.hidden = true;
  root.innerHTML = "";
}

function exportFile() {
  const blob = new Blob([JSON.stringify(exportPayload(state), null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const parts = budapestParts(now());
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = `aramseged-${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  ui.flash = "A fájl letöltése elindult. Ezt küldd át a másik gépre.";
  render(false);
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const next = parseBackup(String(reader.result));
      openModal({
        title: "Lecseréljem a mostani adatokat?",
        text: "A felírások, a gépek és a beállítások helyére a fájl tartalma kerül.",
        ok: "Igen, cserélje",
        cancel: "Mégse",
        onOk: () => {
          state = next;
          save();
          ui.calc = null;
          ui.padMonth = null;
          ui.flash = "Beolvastam a fájlt.";
          go("home", true);
        },
      });
    } catch (error) {
      ui.flash = error.message || "A fájlt nem tudtam beolvasni.";
      render(false);
    }
  };
  reader.readAsText(file);
}

document.addEventListener("click", (event) => {
  const modalOk = event.target.closest("[data-modal-ok]");
  if (modalOk && ui.modal) {
    const action = ui.modal.onOk;
    closeModal();
    action();
    return;
  }
  if (event.target.closest("[data-modal-cancel]")) {
    closeModal();
    return;
  }
  const keyButton = event.target.closest("[data-key]");
  if (keyButton) {
    onPad(keyButton.closest("[data-pad]")?.dataset.pad || "meter", keyButton.dataset.key);
    return;
  }
  const goButton = event.target.closest("[data-go]");
  if (goButton) { go(goButton.dataset.go); return; }
  const device = event.target.closest("[data-device]");
  if (device) { ui.device = device.dataset.device; ui.flash = ""; render(false); return; }
  const hour = event.target.closest("[data-hour]");
  if (hour) { ui.pickedHour = Number(hour.dataset.hour); render(false); return; }
  const preset = event.target.closest("[data-preset]");
  if (preset) {
    const found = PRESETS.find((item) => item.id === preset.dataset.preset);
    if (!found) return;
    ui.calc = { ...found, id: "" };
    render(true);
    return;
  }
  const saved = event.target.closest("[data-saved]");
  if (saved) {
    const found = state.appliances.find((item) => item.id === saved.dataset.saved);
    if (!found) return;
    ui.calc = { ...found };
    render(true);
    return;
  }
  if (event.target.closest("[data-calc-close]")) { ui.calc = null; render(true); return; }
  if (event.target.closest("[data-calc-save]")) { saveCalc(); return; }
  const step = event.target.closest("[data-step]");
  if (step) { stepCalc(step.dataset.step, Number(step.dataset.dir)); return; }
  const remove = event.target.closest("[data-delete]");
  if (remove) { deleteAppliance(remove.dataset.delete); return; }
  const month = event.target.closest("[data-month]");
  if (month && !month.disabled) { shiftMonth(Number(month.dataset.month)); return; }
  if (event.target.closest("[data-save-reading]")) { saveReading(false); return; }
  const tariff = event.target.closest("[data-tariff]");
  if (tariff) { settings().tariff = tariff.dataset.tariff; save(); ui.flash = ""; render(false); return; }
  const area = event.target.closest("[data-area]");
  if (area) {
    settings().area = area.dataset.area;
    settings().prices = pricesForArea(area.dataset.area);
    settings().pricesCustom = false;
    save();
    ui.flash = "Betöltöttem ennek a területnek a listaárait. Ha a számlád más, írd át.";
    render(false);
    return;
  }
  const solar = event.target.closest("[data-solar]");
  if (solar) { settings().solar = solar.dataset.solar === "1"; save(); render(false); return; }
  const price = event.target.closest("[data-price]");
  if (price) {
    ui.priceKey = price.dataset.price;
    ui.pricePad = fmt3(prices()[ui.priceKey]).replace(/\s/g, "");
    render(true);
    return;
  }
  if (event.target.closest("[data-price-cancel]")) { ui.priceKey = null; render(false); return; }
  if (event.target.closest("[data-price-save]")) {
    const value = parsePad(ui.pricePad);
    if (value == null) { ui.flash = "Az árhoz egy szám kell."; render(false); return; }
    prices()[ui.priceKey] = Math.round(value * 1000) / 1000;
    settings().pricesCustom = true;
    ui.priceKey = null;
    save();
    ui.flash = "Elmentettem az árat.";
    render(false);
    return;
  }
  if (event.target.closest("[data-reset-prices]")) {
    settings().prices = pricesForArea(settings().area);
    settings().pricesCustom = false;
    save();
    ui.flash = "Visszaírtam a listaárakat.";
    render(false);
    return;
  }
  if (event.target.closest("[data-export]")) { exportFile(); return; }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "name") {
    state.profile.name = event.target.value.slice(0, 40);
    save();
    document.getElementById("hello").textContent = helloText();
    return;
  }
  const kind = event.target.dataset.padInput;
  if (!kind) return;
  const next = sanitizePad(event.target.value, kind === "price" ? 3 : 1);
  if (kind === "price") ui.pricePad = next;
  else ui.pad = next;
  if (event.target.value !== next) {
    const pos = event.target.selectionStart ?? next.length;
    event.target.value = next;
    const caret = Math.min(pos, next.length);
    event.target.setSelectionRange(caret, caret);
  }
});

document.addEventListener("change", (event) => {
  if (event.target.id !== "import-file") return;
  const file = event.target.files && event.target.files[0];
  event.target.value = "";
  if (file) importFile(file);
});

document.addEventListener("keydown", (event) => {
  if (ui.modal) {
    if (event.key === "Escape") closeModal();
    return;
  }
  if (event.target.dataset && event.target.dataset.padInput && event.key === "Enter") {
    event.preventDefault();
    if (event.target.dataset.padInput === "price") document.querySelector("[data-price-save]")?.click();
    else saveReading(false);
    return;
  }
  if (event.target.matches("input, textarea")) return;
  const priceMode = Boolean(ui.priceKey);
  const meterMode = ui.view === "naplo" && !ui.priceKey;
  if (!priceMode && !meterMode) return;
  let key = null;
  if (/^\d$/.test(event.key)) key = event.key;
  else if (event.key === "," || event.key === ".") key = ",";
  else if (event.key === "Backspace") key = "back";
  else if (event.key === "Escape") key = "c";
  else if (event.key === "Enter") {
    event.preventDefault();
    if (priceMode) document.querySelector("[data-price-save]")?.click();
    else saveReading(false);
    return;
  }
  if (!key) return;
  event.preventDefault();
  onPad(priceMode ? "price" : "meter", key);
});

window.addEventListener("hashchange", () => {
  const next = location.hash.replace("#", "");
  const view = VIEWS.includes(next) ? next : "home";
  if (view === ui.view) return;
  ui.view = view;
  render(true);
});

function boot() {
  const hash = location.hash.replace("#", "");
  ui.view = VIEWS.includes(hash) ? hash : "home";
  if (!VIEWS.includes(hash)) history.replaceState(null, "", "#home");
  render(true);
  if ("serviceWorker" in navigator) {
    const baseHref = document.querySelector("base")?.href || new URL("./", location.href).href;
    navigator.serviceWorker.register(new URL("sw.js", baseHref)).catch(() => {});
  }
  setInterval(() => {
    if (fixedNow || ui.modal) return;
    if (ui.view === "home" || ui.view === "mikor") render(false);
  }, 30000);
}

boot();
