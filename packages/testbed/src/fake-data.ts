import type { ColumnKind, TableSpec } from "./templates.ts";

const firstNames = ["Chidi", "Ngozi", "Emeka", "Amaka", "Tunde", "Funke", "Ifeanyi", "Zainab", "Obinna", "Halima", "Kelechi", "Bisi"];
const lastNames = ["Okafor", "Eze", "Adeyemi", "Bello", "Nwosu", "Okonkwo", "Ibrahim", "Uche", "Balogun", "Obi"];
const areas = ["Awka", "Onitsha", "Enugu", "Lekki", "Ikeja", "Wuse", "Nnewi", "Owerri"];

export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rand: () => number, items: T[]): T => items[Math.floor(rand() * items.length)] as T;

export function fakeValue(kind: ColumnKind, rand: () => number, index: number): string | number {
  const first = pick(rand, firstNames);
  const last = pick(rand, lastNames);
  switch (kind) {
    case "name":
      return `${first} ${last}`;
    case "phone":
      return `+23480${Math.floor(10000000 + rand() * 89999999)}`;
    case "email":
      return `${first.toLowerCase()}.${last.toLowerCase()}${index}@example.com`;
    case "address":
      return `${Math.floor(1 + rand() * 80)} ${pick(rand, ["Zik Avenue", "Ziks Road", "Allen Avenue", "Adetokunbo Ademola"])}, ${pick(rand, areas)}`;
    case "money":
      return Math.floor(1000 + rand() * 90000);
    case "date":
      return new Date(Date.UTC(2026, Math.floor(rand() * 12), 1 + Math.floor(rand() * 27))).toISOString().slice(0, 10);
    case "text":
      return pick(rand, ["Standard", "Premium", "Basic", "Express", "Weekend", "Mathematics", "Lekki apartment", "Wash and set"]);
    default:
      return index;
  }
}

export type Row = Record<string, string | number>;

export function fakeRows(table: TableSpec, owners: string[], perOwner: number, seed: string): Row[] {
  const rand = seededRandom(`${seed}:${table.name}`);
  const rows: Row[] = [];
  const list = table.owned ? owners : ["public"];
  const count = table.owned ? perOwner : 4;
  let index = 1;
  for (const owner of list) {
    for (let i = 0; i < count; i += 1) {
      const row: Row = {};
      for (const [column, kind] of Object.entries(table.columns)) {
        if (kind === "id") row[column] = index;
        else if (kind === "owner") row[column] = owner;
        else row[column] = fakeValue(kind, rand, index);
      }
      rows.push(row);
      index += 1;
    }
  }
  return rows;
}
