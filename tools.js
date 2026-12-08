import { CALCULATORS } from "./catalog.js?v=4";
import { ageAt, clockDuration, datesBetween, shiftDate, turkeyToday } from "./calendar.js?v=1";
import {
  breakEven, electricityCost, grossMargin, loanPayment, marginPrice, savingMonths,
  changeAmount, changeRate, comparePrices, fuelCost, money, number, originalAmount,
  percentage, proportion, splitBill, vat,
} from "./amounts.js?v=3";

import { convertUnit, unitGroups } from "./units.js?v=1";

const int = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const numeric = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 6 });
const dimensions = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "UTC" });
const dateLabel = (value) => date.format(new Date(value + "T00:00:00Z"));

function fixed(value, digits) {
  if (value < 0n) return "-" + fixed(-value, digits);
  const divisor = 10n ** BigInt(digits);
  return int.format(value / divisor) + "," + (value % divisor).toString().padStart(digits, "0");
}

function num(value) {
  if (!Number.isFinite(value)) throw new RangeError("Sonuç hesaplanabilir aralığın dışında.");
  return numeric.format(value);
}

const tl = (value) => fixed(value, 2) + " TL";
const percent = (value) => (value < 0 ? "-%" : "%") + num(Math.abs(value));

const field = (name, label, placeholder) => ({ name, label, placeholder });
const calendarField = (name, label, initial) => ({ name, label, type: "date", initial });
const timeField = (name, label) => ({ name, label, type: "time" });
const integer = (name, label, initial) => ({ name, label, kind: "integer", initial });
const select = (name, label, options) => ({ name, label, type: "select", options });
const row = (label, value) => ({ label, value });

function positive(value) {
  const result = number(value);
  if (result <= 0) throw new RangeError("Sıfırdan büyük bir değer gir.");
  return result;
}

function priceTool(id, direction) {
  const isIncrease = direction === 1;
  const noun = isIncrease ? "Zam" : "İndirim";
  const old = isIncrease ? "Eski tutar" : "Etiket fiyatı";
  const current = isIncrease ? "Yeni tutar" : "İndirimli fiyat";
  const amount = isIncrease ? "Zam tutarı" : "İndirim tutarı";
  const ratio = noun + " oranı (%)";
  return {
    id,
    modes: [
      {
        id: "amount", label: current + " hesapla",
        fields: [field("old", old + " (TL)", "1.234,50"), field("percent", ratio, "10")],
        calculate(values) {
          const result = changeAmount(money(values.old), values.percent, direction);
          return [row(current, tl(result.total)), row(amount, tl(result.difference))];
        },
      },
      {
        id: "ratio", label: noun + " oranını bul",
        fields: [field("old", old + " (TL)"), field("current", current + " (TL)")],
        calculate(values) {
          const result = changeRate(money(values.old), money(values.current), direction);
          return [row(noun + " oranı", percent(result.percent)), row(amount, tl(result.difference))];
        },
      },
      {
        id: "original", label: isIncrease ? "Eski tutarı bul" : "Etiket fiyatını bul",
        fields: [field("current", current + " (TL)"), field("percent", ratio)],
        calculate(values) {
          return [row(old, tl(originalAmount(money(values.current), values.percent, direction)))];
        },
      },
    ],
  };
}

const vatResult = (result) => [
  row("KDV hariç", tl(result.net)),
  row("KDV tutarı", tl(result.tax)),
  row("KDV dahil", tl(result.gross)),
];

const unitLabels = { adet: "adet", kg: "kg", l: "L", m: "m" };

const unitFormat = new Intl.NumberFormat("tr-TR", { maximumSignificantDigits: 12 });

const discount = priceTool("indirim", -1);
discount.modes.push({
  id: "successive", label: "Ardışık iki indirim",
  fields: [field("old", "Etiket fiyatı (TL)"), field("first", "İlk indirim (%)"), field("second", "İkinci indirim (%)")],
  note: "İkinci indirim ilk indirimli fiyata uygulanır. Her aşamada kuruşa yuvarlanır.",
  calculate(values) {
    const original = money(values.old);
    const first = changeAmount(original, values.first, -1).total;
    const final = changeAmount(first, values.second, -1).total;
    return [row("İlk indirimli fiyat", tl(first)), row("Son fiyat", tl(final)), row("Toplam indirim", tl(original - final))];
  },
});

const definitions = [
  priceTool("zam", 1),
  discount,
  {
    id: "yas",
    fields: [calendarField("birth", "Doğum tarihi"), calendarField("asOf", "Hesaplama tarihi", turkeyToday)],
    note: "29 Şubat doğumlular için artık olmayan yıllarda 1 Mart esas alınır.",
    calculate(values) {
      const result = ageAt(values.birth, values.asOf);
      const details = [
        row("Yaş", `${result.years} yıl, ${result.months} ay, ${result.days} gün`),
        row("Toplam", int.format(result.totalDays) + " gün"),
      ];
      if (result.nextBirthday !== null) {
        details.push(row("Sonraki doğum günü", dateLabel(result.nextBirthday)));
        details.push(row("Kalan süre", result.daysToBirthday === 0 ? "Bugün" : result.daysToBirthday + " gün"));
      }
      return details;
    },
  },
  {
    id: "yuzde",
    modes: [
      {
        id: "part", label: "Bir sayının yüzdesini bul",
        fields: [field("a", "Sayı"), field("b", "Yüzde (%)")],
        calculate: (values) => [row("Sonuç", num(percentage("part", number(values.a), number(values.b))))],
      },
      {
        id: "ratio", label: "Bir parça bütünün yüzde kaçı?",
        fields: [field("a", "Parça"), field("b", "Bütün")],
        calculate: (values) => [row("Yüzde", percent(percentage("ratio", number(values.a), number(values.b))))],
      },
      {
        id: "change", label: "Yüzde değişimini bul",
        fields: [field("a", "Başlangıç değeri"), field("b", "Son değer")],
        note: "Değişim, başlangıç değerinin mutlak büyüklüğüne göre hesaplanır.",
        calculate: (values) => [row("Değişim", percent(percentage("change", number(values.a), number(values.b))))],
      },
    ],
  },
  {
    id: "kdv",
    modes: [
      ["net", "KDV hariç tutardan", "KDV hariç tutar (TL)"],
      ["gross", "KDV dahil tutardan", "KDV dahil tutar (TL)"],
      ["tax", "KDV tutarından", "KDV tutarı (TL)"],
    ].map(([id, label, amount]) => ({
      id, label, fields: [field("amount", amount), { ...field("percent", "KDV oranı (%)", "20"), initial: "20" }],
      calculate: (values) => vatResult(vat(money(values.amount), values.percent, id)),
    })),
  },
  {
    id: "gun-farki",
    fields: [
      calendarField("start", "Başlangıç tarihi"), calendarField("end", "Bitiş tarihi"),
      { name: "include", label: "Bitiş gününü de say", type: "checkbox" },
    ],
    note: "Hafta içi sayısı pazartesi ile cuma arasını kapsar. Resmî tatiller ayrıca çıkarılmaz.",
    calculate(values) {
      const result = datesBetween(values.start, values.end, Boolean(values.include));
      return [
        row("Toplam gün", int.format(result.days)),
        row("Hafta ve gün", `${int.format(result.weeks)} hafta, ${result.remainderDays} gün`),
        row("Hafta içi", int.format(result.weekdays) + " gün"),
      ];
    },
  },
  {
    id: "tarih-ekle",
    fields: [calendarField("start", "Başlangıç tarihi", turkeyToday), integer("days", "Gün sayısı")],
    note: "Geriye gitmek için gün sayısını eksi işaretiyle gir.",
    calculate(values) {
      const days = number(values.days);
      if (!Number.isSafeInteger(days)) throw new RangeError("Gün sayısını tam sayı gir.");
      return [row("Yeni tarih", dateLabel(shiftDate(values.start, days)))];
    },
  },
  {
    id: "saat-farki",
    fields: [timeField("start", "Başlangıç saati"), timeField("end", "Bitiş saati")],
    note: "Bitiş saati daha erkense ertesi gün kabul edilir.",
    calculate(values) {
      const result = clockDuration(values.start, values.end);
      const details = [row("Süre", `${result.hours} saat, ${result.minutes} dakika`),
        row("Toplam dakika", int.format(result.totalMinutes))];
      if (result.nextDay) details.push(row("Bitiş", "Ertesi gün"));
      return details;
    },
  },
  {
    id: "birim-fiyat",
    fields: [
      select("unit", "Miktar birimi", Object.entries(unitLabels)),
      field("priceA", "1. ürünün fiyatı (TL)"), field("quantityA", "1. ürünün miktarı"),
      field("priceB", "2. ürünün fiyatı (TL)"), field("quantityB", "2. ürünün miktarı"),
    ],
    note: "İki miktarı da aynı birimde gir. 750 gram için kg seçip 0,75 yazabilirsin.",
    calculate(values) {
      const result = comparePrices(money(values.priceA), values.quantityA, money(values.priceB), values.quantityB);
      const suffix = " TL / " + unitLabels[values.unit];
      return [
        row("1. ürün", fixed(result.first, 4) + suffix),
        row("2. ürün", fixed(result.second, 4) + suffix),
        row("Karşılaştırma", result.cheaper ? result.cheaper + ". ürün daha uygun" : "Birim fiyatlar eşit"),
      ];
    },
  },
  {
    id: "yakit",
    fields: [
      field("distance", "Mesafe (km)"), field("consumption", "Ortalama tüketim (L/100 km)", "6,5"),
      field("price", "Litre fiyatı (TL)"),
    ],
    calculate(values) {
      const result = fuelCost(values.distance, values.consumption, money(values.price));
      return [
        row("Yakıt maliyeti", tl(result.total)),
        row("Yakıt miktarı", num(result.litres) + " L"),
        row("Kilometre başına", fixed(result.perKm, 4) + " TL"),
      ];
    },
  },
  {
    id: "hesap-bolus",
    fields: [field("amount", "Hesap tutarı (TL)"), { ...field("tip", "Bahşiş (%)"), initial: "0" },
      integer("people", "Kişi sayısı", "2")],
    calculate(values) {
      const people = number(values.people);
      const result = splitBill(money(values.amount), values.tip, people);
      const details = [row("Toplam", tl(result.total)), row("Bahşiş", tl(result.tip))];
      if (result.extraPeople) {
        details.push(row("Kişi başı dağılım", `${result.extraPeople} kişi ${tl(result.baseShare + 1n)}, ${people - result.extraPeople} kişi ${tl(result.baseShare)}`));
      } else {
        details.push(row("Kişi başı", tl(result.baseShare)));
      }
      return details;
    },
  },
  {
    id: "oran",
    fields: [field("a", "İlk miktar"), field("b", "İlk miktarın karşılığı"),
      field("c", "Yeni miktar")],
    calculate: (values) => [row("Yeni miktarın karşılığı", num(proportion(number(values.a), number(values.b), number(values.c))))],
  },
  {
    id: "desi",
    fields: [field("width", "En (cm)", "40"), field("length", "Boy (cm)", "30"),
      field("height", "Yükseklik (cm)", "20"), integer("divisor", "Hacim böleni", "3000")],
    note: "Kargo firmasının kullandığı böleni biliyorsan değiştirebilirsin.",
    calculate(values) {
      const volume = positive(values.width) * positive(values.length) * positive(values.height);
      const divisor = positive(values.divisor);
      if (!Number.isSafeInteger(divisor)) throw new RangeError("Hacim bölenini tam sayı olarak gir.");
      return [row("Kargo desisi", num(volume / divisor) + " desi"), row("Koli hacmi", num(volume / 1000) + " L")];
    },
  },
  {
    id: "ekran-olcusu",
    fields: [field("diagonal", "Ekran köşegeni (inç)", "55"),
      select("ratio", "Ekran oranı", ["16:9", "16:10", "21:9", "32:9", "4:3"].map(ratio => [ratio, ratio]))],
    note: "Sonuç ekran alanının ölçüsüdür. Çerçeve ve ayak ölçüleri için cihazın teknik bilgilerine bak.",
    calculate(values) {
      const diagonal = positive(values.diagonal) * 2.54;
      if (!Number.isFinite(diagonal)) throw new RangeError("Ekran boyutu hesaplanabilir aralığın dışında.");
      const [x, y] = values.ratio.split(":").map(Number);
      const scale = diagonal / Math.hypot(x, y);
      const width = x * scale;
      const height = y * scale;
      const result = [row("Ekran eni", dimensions.format(width) + " cm"),
        row("Ekran boyu", dimensions.format(height) + " cm"),
        row("Köşegen", dimensions.format(diagonal) + " cm")];
      if (width > 0 && height > 0 && width <= 2000 && height <= 500) {
        const params = new URLSearchParams({ ekranEni: Math.ceil(width), ekranBoyu: Math.ceil(height) });
        result.push({ ...row("Oda yerleşimi", "Oda planında aç"), href: "/ev/yerlesim/?" + params + "#furniture" });
      }
      return result;
    },
  },
  {
    id: "birim",
    modes: unitGroups.map(group => {
      const [id, label, units] = group;
      const options = units.map(([unit]) => [unit, unit]);
      return {
        id, label,
        fields: [field("value", "Değer"), select("from", "Kaynak birim", options),
          select("to", "Hedef birim", [...options.slice(1), options[0]])],
        calculate(values) {
          const converted = convertUnit(number(values.value), group, values.from, values.to);
          if (!Number.isFinite(converted)) throw new RangeError("Sonuç hesaplanabilir aralığın dışında.");
          return [row("Karşılığı", unitFormat.format(converted) + " " + values.to)];
        },
      };
    }),
  },
  {
    id: "elektrik",
    fields: [field("watts", "Cihaz gücü (W)", "1500"), field("hours", "Günlük çalışma (saat)", "2"),
      integer("days", "Gün sayısı", "30"), field("price", "Elektrik birim fiyatı (TL/kWh)")],
    note: "Kendi birim fiyatını gir. Tutar sabit güç ve kullanım süresine göre tahmin edilir.",
    calculate(values) {
      const result = electricityCost(values.watts, values.hours, number(values.days), values.price);
      return [row("Elektrik tüketimi", num(result.kwh) + " kWh"), row("Tahmini maliyet", tl(result.cost))];
    },
  },
  {
    id: "kar-marji",
    note: "Maliyet ve satış tutarlarını aynı vergi esasına göre gir.",
    modes: [
      {
        id: "margin", label: "Alış ve satıştan kârı bul",
        fields: [field("cost", "Birim maliyet (TL)"), field("sale", "Birim satış fiyatı (TL)")],
        calculate(values) {
          const result = grossMargin(money(values.cost), money(values.sale));
          return [row("Birim kâr / zarar", tl(result.profit)),
            row("Satış fiyatına göre kâr marjı", result.margin === null ? "Tanımsız" : percent(result.margin)),
            row("Maliyete göre kâr oranı", result.markup === null ? "Tanımsız" : percent(result.markup))];
        },
      },
      {
        id: "price", label: "Hedef marjdan fiyatı bul",
        fields: [field("cost", "Birim maliyet (TL)"), field("target", "Hedef brüt marj (%)")],
        calculate(values) {
          const cost = money(values.cost), price = marginPrice(cost, values.target);
          return [row("En düşük satış fiyatı", tl(price)), row("Birim kâr", tl(price - cost))];
        },
      },
    ],
  },
  {
    id: "basabas",
    fields: [field("fixed", "Dönemin sabit gideri (TL)"), field("variable", "Birim değişken maliyet (TL)"),
      field("price", "Birim satış fiyatı (TL)")],
    note: "Birim maliyetin ve satış fiyatının sabit kaldığı kabul edilir.",
    calculate(values) {
      const result = breakEven(money(values.fixed), money(values.price), money(values.variable));
      return [row("Gerekli satış", int.format(result.units) + " adet"), row("Bu satıştan ciro", tl(result.revenue)),
        row("Birim katkı", tl(result.contribution))];
    },
  },
  {
    id: "kredi",
    fields: [field("principal", "Kredi tutarı (TL)", "100.000"), field("rate", "Aylık faiz oranı (%)", "3,49"),
      integer("months", "Vade (ay)", "12"),
      select("type", "Kredi türü", [["tuketici", "İhtiyaç veya taşıt (KKDF ve BSMV dahil)"], ["konut", "Konut (vergisiz)"]])],
    note: "İhtiyaç ve taşıt kredilerinde faize %15 KKDF ve %15 BSMV eklenir. Dosya masrafı ve sigorta dahil değildir.",
    calculate(values) {
      const result = loanPayment(money(values.principal), values.rate, values.months, values.type === "konut" ? 0 : 0.3);
      const rows = [row("Aylık taksit", tl(result.installment)), row("Toplam geri ödeme", tl(result.total)),
        row("Toplam faiz", tl(result.interest))];
      if (result.tax) rows.push(row("KKDF ve BSMV", tl(result.tax)));
      return rows;
    },
  },
  {
    id: "birikim",
    fields: [field("goal", "Hedef tutar (TL)"), { ...field("saved", "Mevcut birikim (TL)"), initial: "0" },
      field("monthly", "Aylık birikim (TL)")],
    note: "Her ay aynı tutar eklenir. Faiz ve fiyat değişimleri hesaba katılmaz.",
    calculate(values) {
      const result = savingMonths(money(values.goal), money(values.saved), money(values.monthly));
      return [row("Hedefe kalan", tl(result.remaining)), row("Gereken süre", int.format(result.months) + " ay")];
    },
  },
];

export const tools = CALCULATORS.map((entry) => ({ ...entry, ...definitions.find((tool) => tool.id === entry.id) }));
