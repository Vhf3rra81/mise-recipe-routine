import { describe, expect, it } from "vitest";
import { shopping, type Data } from "./domain";
import { balances, clearMovements, migrationMovements, movement, setTaskCompleted, MIGRATION_NOTE } from "./movements";
import { diff, flatten, hydrate, type Snapshot } from "./sync-model";

const fixture = (): Data => ({
  recipes: [{ id: "r", name: "Pão", category: "", yield: "1", ingredients: [{ id: "i", product: "Farinha", quantity: "300", unit: "g" }], instructions: "", notes: "", attachments: [] }],
  tasks: [{ id: "t", name: "Pão", date: "2026-12-06", shift: "Manhã", time: "", type: "Produção", recipeId: "r", people: "2", notes: "" }],
  productions: [], people: {}, stock: [],
  products: { farinha: { unit: "kg", packUnit: "saco", pack: "1", packContent: "1", minUse: "", fraction: true } },
  movements: [movement("Farinha", "entry", 2, "saco")],
});
const qty = (d: Data) => balances(d).find((b) => b.productKey === "farinha")?.qty;

describe("Inventário por movimentos", () => {
  it("stock é a soma dos movimentos, com fração aberta", () => {
    expect(qty(fixture())).toBe(2);
  });
  it("concluir uma tarefa consome na unidade de compra (600 g = 0,6 saco)", () => {
    expect(qty(setTaskCompleted(fixture(), "t", true))).toBe(1.4);
  });
  it("reabrir cria o movimento inverso e repõe o stock", () => {
    const reopened = setTaskCompleted(setTaskCompleted(fixture(), "t", true), "t", false);
    expect(qty(reopened)).toBe(2);
    expect(reopened.movements?.filter((m) => m.kind === "consumption")).toHaveLength(2);
  });
  it("tarefas não concluídas não consomem stock", () => {
    expect(qty(fixture())).toBe(2);
  });
  it("concluir não altera as Compras", () => {
    const d = fixture();
    expect(shopping(setTaskCompleted(d, "t", true), "2026-12-01", "2026-12-07")).toEqual(shopping(d, "2026-12-01", "2026-12-07"));
  });
  it("limpar valores cria ajustes que levam o saldo a zero", () => {
    const cleared = clearMovements(fixture());
    expect(qty(cleared)).toBe(0);
    expect(cleared.movements?.at(-1)?.kind).toBe("adjustment");
  });
  it("migra o stock atual em entradas com a nota e id determinístico", () => {
    const d: Data = { ...fixture(), movements: [], stock: [{ id: "s", product: "Farinha", amount: 1500, unit: "g", date: "2026-12-01" }] };
    const m = migrationMovements(d, "2026-12-06");
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ kind: "entry", unit: "saco", note: MIGRATION_NOTE, id: "migrated:farinha:saco" });
    expect(m[0]?.qty).toBeCloseTo(1.5);
  });
  it("concluir uma tarefa aberta depois da migração consome uma só vez", () => {
    const d: Data = { ...fixture(), movements: [], stock: [{ id: "s", product: "Farinha", amount: 1500, unit: "g", date: "2026-12-01" }] };
    const migrated = { ...d, stock: [], movements: migrationMovements(d, "2026-12-06") };
    expect(qty(setTaskCompleted(migrated, "t", true))).toBeCloseTo(0.9);
  });
  it("os movimentos nunca são editados nem apagados pela sincronização", () => {
    const d = fixture();
    const base: Snapshot = Object.fromEntries(Object.entries(flatten(d)).map(([k, v]) => [k, { table: v.table, id: k, kitchen_owner: "o", entity_key: v.key, version: 1, updated_at: "", deleted_at: null, payload: v.value }]));
    const edited = hydrate(base);
    edited.movements = [];
    expect(diff(base, edited).filter((o) => o.table === "stock_movements")).toEqual([]);
  });
  it("dois dispositivos a concluir a mesma tarefa geram os mesmos ids de consumo", () => {
    const a = setTaskCompleted(fixture(), "t", true);
    const b = setTaskCompleted(fixture(), "t", true);
    const ids = (d: Data) => d.movements?.filter((m) => m.kind === "consumption").map((m) => m.id);
    expect(ids(a)).toEqual(ids(b));
    expect(ids(a)).toHaveLength(1);
  });
  it("concluir, reabrir e voltar a concluir usa ids distintos e consome uma só vez", () => {
    const d = setTaskCompleted(setTaskCompleted(setTaskCompleted(fixture(), "t", true), "t", false), "t", true);
    const ids = d.movements?.filter((m) => m.kind === "consumption").map((m) => m.id) ?? [];
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect(qty(d)).toBe(1.4);
  });
  it("o consumo duplicado de um segundo dispositivo é descartado pelo id (ON CONFLICT DO NOTHING)", () => {
    const base = fixture();
    const first = setTaskCompleted(base, "t", true);
    const second = setTaskCompleted(base, "t", true);
    const merged = new Map([...(first.movements ?? []), ...(second.movements ?? [])].map((m) => [m.id, m]));
    expect(balances({ ...base, movements: [...merged.values()] }).find((x) => x.productKey === "farinha")?.qty).toBe(1.4);
  });
});
