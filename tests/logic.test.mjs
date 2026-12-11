import assert from "node:assert/strict";
import test from "node:test";
import {
  ANNUAL_LIMIT,
  applianceDailyKwh,
  appliancePeriods,
  budapestDate,
  budapestParts,
  consumptionBlocks,
  explain,
  isA2Valley,
  isBudapestDST,
  isHeatingSeason,
  limitReport,
  parseBackup,
  pricesForArea,
  exportPayload,
  defaultState,
  monthCost,
  kwhBeforeBlock,
  activeUnitPrice,
} from "../js/logic.js";

test("Budapest winter and summer clock", () => {
  const winter = budapestDate(2026, 12, 10, 19, 0);
  const wp = budapestParts(winter);
  assert.equal(wp.hour, 19);
  assert.equal(wp.weekday, 4);
  assert.equal(isBudapestDST(winter), false);

  const summer = budapestDate(2026, 7, 15, 12, 0);
  assert.equal(budapestParts(summer).hour, 12);
  assert.equal(isBudapestDST(summer), true);
});

test("A2 zones follow the MVM clock, weekends are valley", () => {
  assert.equal(isA2Valley(19, 4, false), false);
  assert.equal(isA2Valley(22, 4, false), true);
  assert.equal(isA2Valley(5, 4, false), true);
  assert.equal(isA2Valley(6, 4, false), false);
  assert.equal(isA2Valley(7, 4, true), false);
  assert.equal(isA2Valley(6, 4, true), true);
  assert.equal(isA2Valley(23, 4, true), true);
  assert.equal(isA2Valley(12, 6, false), true);
  assert.equal(isA2Valley(12, 0, true), true);
});

test("A1 price is flat all day and the evening is only a grid warning", () => {
  const prices = pricesForArea("ELMU");
  const evening = explain({
    tariff: "A1",
    solar: false,
    device: "mosas",
    date: budapestDate(2026, 12, 10, 19, 0),
    prices,
  });
  assert.equal(evening.nowLevel, "bad");
  assert.equal(new Set(evening.hours.map((h) => h.ft)).size, 1);
  assert.equal(evening.hours[0].ft, 36.208);
  assert.match(evening.title, /nem a legjobb/);
  assert.match(evening.text, /ugyanannyi|egész nap/i);

  const noon = explain({
    tariff: "A1",
    solar: false,
    device: "mosas",
    date: budapestDate(2026, 12, 10, 12, 0),
    prices,
  });
  assert.equal(noon.nowLevel, "good");
  assert.match(noon.title, /jó idő/);
});

test("cooking is not scolded on a flat tariff", () => {
  const result = explain({
    tariff: "A1",
    device: "fozes",
    date: budapestDate(2026, 12, 10, 19, 0),
    prices: pricesForArea("ELMU"),
  });
  assert.equal(result.level, "ok");
  assert.match(result.title, /Főzz/);
});

test("phone is always fine", () => {
  const result = explain({
    tariff: "A1",
    device: "telefon",
    date: budapestDate(2026, 12, 10, 19, 0),
    prices: pricesForArea("ELMU"),
  });
  assert.equal(result.level, "good");
});

test("solar shifts midday ahead of the A1 flat price", () => {
  const summer = explain({
    tariff: "A1",
    solar: true,
    device: "mosas",
    date: budapestDate(2026, 7, 15, 12, 0),
    prices: pricesForArea("ELMU"),
  });
  assert.equal(summer.nowLevel, "good");
  assert.match(summer.text, /napelem|tető/i);

  const winterEve = explain({
    tariff: "A1",
    solar: true,
    device: "auto",
    date: budapestDate(2026, 12, 10, 19, 0),
    prices: pricesForArea("ELMU"),
  });
  assert.equal(winterEve.level, "bad");
  assert.match(winterEve.title, /délben/);
});

test("A2 Thursday evening is peak and Saturday noon is valley", () => {
  const prices = pricesForArea("ELMU");
  const peak = explain({
    tariff: "A2",
    device: "mosas",
    date: budapestDate(2026, 12, 10, 19, 0),
    prices,
  });
  assert.equal(peak.nowLevel, "bad");
  assert.equal(peak.nowFt, prices.a2Peak);
  assert.ok(prices.a2Peak > prices.a2Valley);

  const weekend = explain({
    tariff: "A2",
    device: "mosas",
    date: budapestDate(2026, 12, 12, 12, 0),
    prices,
  });
  assert.equal(budapestParts(weekend.parts ? budapestDate(2026, 12, 12, 12, 0) : new Date()).weekday, 6);
  assert.equal(weekend.nowLevel, "good");
  assert.equal(weekend.nowFt, prices.a2Valley);
});

test("published ELMŰ A1 and B prices stay exact", () => {
  const p = pricesForArea("ELMU");
  assert.equal(p.a1, 36.208);
  assert.equal(p.b, 23.152);
  assert.equal(p.a1Market, 70.104);
  assert.equal(p.bMarket, 60.935);
  assert.equal(p.a2Peak, 42.458);
  assert.equal(p.a2Valley, 32.168);
  const eon = pricesForArea("EON");
  assert.equal(eon.a1, 35.293);
  assert.equal(eon.b, 23.52);
});

test("heating season boundaries", () => {
  assert.equal(isHeatingSeason(10, 14), false);
  assert.equal(isHeatingSeason(10, 15), true);
  assert.equal(isHeatingSeason(4, 15), true);
  assert.equal(isHeatingSeason(4, 16), false);
  assert.equal(isHeatingSeason(1, 1), true);
  assert.equal(isHeatingSeason(7, 1), false);
});

test("appliance math uses watts, cycles, and daily presets", () => {
  assert.equal(applianceDailyKwh({ mode: "power", watts: 2000, hoursPerDay: 3 }), 6);
  assert.ok(Math.abs(applianceDailyKwh({ mode: "cycle", kwhPerCycle: 0.9, cyclesPerWeek: 3 }) - (0.9 * 3) / 7) < 1e-9);
  const fridge = appliancePeriods({ mode: "daily", kwhPerDay: 0.7 });
  assert.equal(fridge.day, 0.7);
  assert.equal(fridge.month, 21);
  assert.ok(Math.abs(fridge.year - 255.5) < 1e-6);
});

test("meter diary projects past the annual limit from a fast pace", () => {
  const readings = [
    { id: "a", y: 2026, m: 7, d: 31, kwh: 10000 },
    { id: "b", y: 2026, m: 8, d: 31, kwh: 10220 },
    { id: "c", y: 2026, m: 9, d: 30, kwh: 10420 },
    { id: "d", y: 2026, m: 10, d: 31, kwh: 10650 },
    { id: "e", y: 2026, m: 11, d: 30, kwh: 10920 },
  ];
  const blocks = consumptionBlocks(readings);
  assert.deepEqual(blocks.map((b) => b.kwh), [220, 200, 230, 270]);
  const report = limitReport(readings, budapestDate(2026, 12, 10, 12, 0), "A1");
  assert.equal(report.year.days, 365);
  assert.equal(report.knownDays, 121);
  assert.ok(report.knownKwh > 900 && report.knownKwh < 920);
  assert.ok(report.projectedKwh > ANNUAL_LIMIT);
  assert.equal(report.status, "over");

  const nov = blocks[3];
  const before = kwhBeforeBlock(readings, nov, report.year.start);
  const cost = monthCost(nov, "A1", pricesForArea("ELMU"), before);
  assert.equal(cost.marketKwh, 0);
  assert.ok(cost.ft > 270 * 36 && cost.ft < 270 * 37);
});

test("a single reading is not consumption", () => {
  const report = limitReport([{ y: 2026, m: 12, d: 10, kwh: 11000 }], budapestDate(2026, 12, 10, 12, 0));
  assert.equal(report.status, "unknown");
  assert.equal(report.projectedKwh, null);
});

test("GEO has no annual cap and a meter break does not invent consumption", () => {
  const readings = [
    { y: 2026, m: 8, d: 1, kwh: 5000 },
    { y: 2026, m: 9, d: 1, kwh: 10, breakBefore: true },
    { y: 2026, m: 10, d: 1, kwh: 40 },
  ];
  const blocks = consumptionBlocks(readings);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].kwh, 30);
  const report = limitReport(readings, budapestDate(2026, 10, 2, 12, 0), "GEO");
  assert.equal(report.status, "nocap");
});

test("over-limit calculator price switches only when asked", () => {
  const prices = pricesForArea("ELMU");
  const cheap = activeUnitPrice("A1", prices, { overLimit: false, date: budapestDate(2026, 12, 10, 12, 0) });
  const dear = activeUnitPrice("A1", prices, { overLimit: true, date: budapestDate(2026, 12, 10, 12, 0) });
  assert.equal(cheap.ft, 36.208);
  assert.equal(dear.ft, 70.104);
});

test("export and import round-trip, and a foreign file is refused", () => {
  const state = defaultState();
  state.profile.name = "Antal";
  state.readings.push({ id: "r1", y: 2026, m: 11, d: 30, kwh: 10920 });
  const text = JSON.stringify(exportPayload(state));
  const back = parseBackup(text);
  assert.equal(back.profile.name, "Antal");
  assert.equal(back.readings[0].kwh, 10920);
  assert.throws(() => parseBackup('{"app":"más"}'), /Villanyszámla/);
  const oldFile = JSON.parse(text);
  oldFile.app = "Áramsegéd";
  assert.equal(parseBackup(JSON.stringify(oldFile)).readings[0].kwh, 10920);
  assert.throws(() => parseBackup("nem json"), /nem olvasható/);
});
