import type { RawCell } from "../model/types";

/** `symbol`: a currency symbol written with the number, such as "£" in "£60,519.22". */
export type ParsedNumber = { kind: "blank" } | { kind: "number"; value: number; symbol?: string } | { kind: "invalid" };

const PLAIN = /^-?\d+(\.\d+)?$/;
const GROUPED = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;

/**
 * Currency symbols that may be written before or after an amount. The symbol is kept exactly as written
 * and becomes that row's unit; it is never turned into a currency code such as GBP.
 */
export const CURRENCY_SYMBOLS = ["£", "$", "€", "¥", "₹", "৳", "₩", "₦", "₱", "₺", "₽"];

/** Split "-£32,434.80", "£-5", or "5 €" into the bare number and its symbol. */
function splitSymbol(text: string): { body: string; symbol?: string } {
  let rest = text;
  let sign = "";
  if (rest.startsWith("-")) {
    sign = "-";
    rest = rest.slice(1).trimStart();
  }
  let symbol = CURRENCY_SYMBOLS.find((s) => rest.startsWith(s));
  if (symbol) {
    rest = rest.slice(symbol.length).trimStart();
    if (!sign && rest.startsWith("-")) {
      sign = "-";
      rest = rest.slice(1).trimStart();
    }
  } else {
    symbol = CURRENCY_SYMBOLS.find((s) => rest.endsWith(s));
    if (symbol) rest = rest.slice(0, -symbol.length).trimEnd();
  }
  return symbol ? { body: sign + rest, symbol } : { body: text };
}

/**
 * Accept typed numbers, plain decimals, and comma-grouped thousands, with an optional currency symbol.
 * Blank stays blank, never zero.
 */
export function parseNumber(cell: RawCell): ParsedNumber {
  if (cell.typed?.t === "number") {
    return Number.isFinite(cell.typed.value) ? { kind: "number", value: cell.typed.value } : { kind: "invalid" };
  }
  const text = cell.text.trim();
  if (text === "") return { kind: "blank" };
  const { body, symbol } = splitSymbol(text);
  if (!PLAIN.test(body) && !GROUPED.test(body)) return { kind: "invalid" };
  const value = Number(body.replace(/,/g, ""));
  if (!Number.isFinite(value)) return { kind: "invalid" };
  return symbol ? { kind: "number", value, symbol } : { kind: "number", value };
}

/** The distinct currency symbols written in some cells, in first-seen order. */
export function symbolsIn(cells: readonly RawCell[]): string[] {
  const seen = new Set<string>();
  for (const cell of cells) {
    const parsed = parseNumber(cell);
    if (parsed.kind === "number" && parsed.symbol) seen.add(parsed.symbol);
  }
  return [...seen];
}
