// Her satırdaki çarpan, miktarı o grubun temel birimine çevirir.
export const unitGroups = [
  ["uzunluk", "Uzunluk", [["m",1],["cm",0.01],["mm",0.001],["km",1000],["inç",0.0254],["fit",0.3048],["mil",1609.344]]],
  ["kutle", "Kütle", [["kg",1],["g",0.001],["mg",0.000001],["ton",1000],["libre",0.45359237]]],
  ["hacim", "Hacim", [["L",1],["mL",0.001],["cL",0.01],["m³",1000],["ABD galonu",3.785411784]]],
  ["alan", "Alan", [["m²",1],["cm²",0.0001],["km²",1e6],["dekar",1000],["hektar",1e4]]],
  ["sicaklik", "Sıcaklık", [["°C",1],["°F",1],["K",1]]],
  ["hiz", "Hız", [["km/sa",1],["m/sn",3.6],["mil/sa",1.609344],["knot",1.852]]],
  ["veri", "Dosya boyutu", [["B",1],["kB",1000],["MB",1e6],["GB",1e9],["TB",1e12],["KiB",1024],["MiB",1024**2],["GiB",1024**3],["TiB",1024**4]]],
];

export function convertUnit(value, group, from, to) {
  if (group[0] === "sicaklik") {
    const celsius = from === "°F" ? (value - 32) * 5 / 9 : from === "K" ? value - 273.15 : value;
    if (celsius < -273.15 - 1e-10) throw new RangeError("Sıcaklık mutlak sıfırın altında olamaz.");
    return to === "K" ? celsius + 273.15 : to === "°F" ? celsius * 9 / 5 + 32 : celsius;
  }
  const scale = new Map(group[2]);
  return value * (scale.get(from) / scale.get(to));
}
