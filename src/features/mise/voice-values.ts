export function speechKey(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.!?]$/g, "")
    .trim();
}

const numbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  cero: 0, uno: 1, dos: 2, cuatro: 4, siete: 7, ocho: 8, nueve: 9, diez: 10,
  doce: 12, catorce: 14, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, ochenta: 80,
  cien: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400,
  quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  catorze: 14,
  quatorze: 14,
  quinze: 15,
  dezasseis: 16,
  dezessete: 17,
  dezassete: 17,
  dezoito: 18,
  dezanove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500,
  seiscentos: 600,
  setecentos: 700,
  oitocentos: 800,
  novecentos: 900,
};
function integer(text: string): number | null {
  if (/^\d+$/.test(text.trim())) return Number(text);
  let total = 0;
  let group = 0;
  let found = false;
  for (const word of text.trim().split(/[\s-]+/)) {
    if (["e", "and", "y"].includes(word)) continue;
    if (word === "hundred") { group = (group || 1) * 100; found = true; continue; }
    if (word === "mil" || word === "thousand") {
      total += (group || 1) * 1000;
      group = 0;
      found = true;
    } else {
      const value = numbers[word];
      if (value === undefined) return null;
      group += value;
      found = true;
    }
  }
  return found ? total + group : null;
}
export function spokenNumber(text: string): string | null {
  const clean = speechKey(text);
  if (/^\d+([.,]\d+)?$/.test(clean)) return clean.replace(".", ",");
  const [whole, fraction] = clean.split(/\s+(?:virgula|ponto|point|comma|coma|punto)\s+/);
  const value = integer(whole ?? "");
  if (value === null) return null;
  if (fraction === undefined) return String(value);
  const digits = fraction.split(/\s+/).map((word) => integer(word));
  const decimal = digits.every((digit) => digit !== null && digit < 10)
    ? digits.join("")
    : integer(fraction)?.toString();
  return decimal === undefined ? null : `${value},${decimal}`;
}
const months = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const englishMonths = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const spanishMonths = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function spokenDate(text: string): string | null {
  const clean = speechKey(text).replace(/^(?:dia|day)\s+/, "");
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const numeric = clean.match(/^(\d{1,2})[ /-](\d{1,2})[ /-](\d{4})$/);
  const words = clean.match(/^(.+?) de (\w+) de (.+)$/) ?? clean.match(/^(.+?)\s+(\w+)\s+(.+)$/);
  const monthFirst = clean.match(/^(\w+)\s+(\d{1,2}),?\s+(\d{4})$/);
  let year: number | null = null,
    month: number | null = null,
    day: number | null = null;
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]);
    year = Number(numeric[3]);
  } else if (words) {
    day = integer(words[1] ?? "");
    const name = words[2] ?? "";
    month = Math.max(months.indexOf(name), englishMonths.indexOf(name), spanishMonths.indexOf(name)) + 1;
    year = integer(words[3] ?? "");
  }
  if (monthFirst && englishMonths.includes(monthFirst[1] ?? "")) {
    month = englishMonths.indexOf(monthFirst[1] ?? "") + 1;
    day = Number(monthFirst[2]);
    year = Number(monthFirst[3]);
  }
  if (year === null || month === null || day === null || year < 1000 || year > 9999) return null;
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
export function spokenTime(text: string): string | null {
  const clean = speechKey(text)
    .replace(/^as\s+/, "")
    .replace(/\s+minutos?$/, "");
  const parts = /\s+horas?/.test(clean)
    ? clean.split(/\s+horas?(?:\s+e)?\s*/)
    : clean.includes(":")
      ? clean.split(":")
      : clean.split(/\s+e\s+/);
  const hour = integer(parts[0] ?? "");
  const minuteText = parts.slice(1).join(" e ").trim();
  const minute = minuteText === "meia" ? 30 : minuteText ? integer(minuteText) : 0;
  if (hour === null || minute === null || hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function voiceValue(
  text: string,
  kind: string,
  options: { label: string; value: string }[] = [],
): string | null {
  if (kind === "select") {
    const key = speechKey(text);
    const exact = options.filter((o) => speechKey(o.label) === key || speechKey(o.value) === key);
    if (exact.length === 1) return exact[0]?.value ?? null;
    const short = options.filter((o) => speechKey(o.label).replace(/-feira$/, "") === key);
    return short.length === 1 ? (short[0]?.value ?? null) : null;
  }
  if (kind === "numeric" || kind === "decimal" || kind === "number") return spokenNumber(text);
  if (kind === "date") return spokenDate(text);
  if (kind === "time") return spokenTime(text);
  return text.trim() || null;
}
