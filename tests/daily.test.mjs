import test from "node:test";
import assert from "node:assert/strict";
import { breakEven, electricityCost, grossMargin, loanPayment, marginPrice, savingMonths } from "../amounts.js";
import { convertUnit, unitGroups } from "../units.js";
import { tools } from "../tools.js";

test("birim dönüşümlerinde ondalık/ikilik veri ve sıcaklık", () => {
  const convert = (v, id, a, b) => convertUnit(v, unitGroups.find(g => g[0] === id), a, b);
  assert.equal(convert(1, "veri", "GiB", "MiB"), 1024);
  assert.equal(convert(1, "veri", "GB", "MB"), 1000);
  assert.equal(convert(32, "sicaklik", "°F", "°C"), 0);
  assert.equal(convert(-40, "sicaklik", "°C", "°F"), -40);
  assert.throws(() => convert(-1, "sicaklik", "K", "°C"), RangeError);
  assert.equal(convert(1, "alan", "hektar", "m²"), 10000);
});

test("elektrik hesabı kesirli tarifeyi korur", () => {
  assert.deepEqual(electricityCost("1500", "2,5", 30, "3,125"), { kwh: 112.5, cost: 35156n });
  assert.throws(() => electricityCost("100", "25", 30, "1"), RangeError);
});

test("kâr ve zarar, hedef fiyatın kuruş sınırı", () => {
  assert.deepEqual(grossMargin(12500n, 10000n), { profit: -2500n, margin: -25, markup: -20 });
  assert.equal(grossMargin(0n, 100n).markup, null);
  assert.equal(marginPrice(10000n, "40"), 16667n);
  assert.throws(() => marginPrice(10000n, "100"), RangeError);
});

test("başabaş satış ve birikim hesabı tavana yuvarlanır", () => {
  assert.deepEqual(breakEven(100n, 81n, 50n), { units: 4n, revenue: 324n, contribution: 31n });
  assert.throws(() => breakEven(100n, 50n, 50n), RangeError);
  assert.deepEqual(savingMonths(1000n, 300n, 130n), { remaining: 700n, months: 6n });
  assert.deepEqual(savingMonths(1000n, 1200n, 0n), { remaining: 0n, months: 0n });
  assert.throws(() => savingMonths(1000n, 0n, 0n), RangeError);
});

test("ardışık indirim ikinci oranı indirimli tutara uygular", () => {
  const mode = tools.find(t => t.id === "indirim").modes.find(m => m.id === "successive");
  assert.deepEqual(mode.calculate({ old: "200", first: "20", second: "10" }).map(row => row.value),
    ["160,00 TL", "144,00 TL", "56,00 TL"]);
  const margin = tools.find(t => t.id === "kar-marji").modes[0];
  assert.equal(margin.calculate({cost:"1", sale:"0,90"})[0].value, "-0,10 TL");
});

test("kredi taksiti banka ödeme planıyla aynı", () => {
  // İş Bankası örnek planı: 400.000 TL, 24 ay, %3,4 → 27.374,92 TL taksit, 656.998,08 TL toplam
  const r = loanPayment(40000000n, "3,4", 24, 0.3);
  assert.equal(r.installment, 2737492n);
  assert.equal(r.total, 65699808n);
  assert.equal(r.interest + r.tax, r.cost);
  assert.equal(loanPayment(120000n, "0", 12).installment, 10000n);
  assert.throws(() => loanPayment(0n, "2", 12), RangeError);
});
