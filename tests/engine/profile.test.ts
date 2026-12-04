import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import { gridToTable } from "@/lib/datatheater/import/table";
import { parseCsvBytes } from "@/lib/datatheater/import/csv";
import { normalizeHeader } from "@/lib/datatheater/profile/aliases";
import { profileTable, unitFromHeader } from "@/lib/datatheater/profile/candidates";
import { profileColumns } from "@/lib/datatheater/profile/valueKinds";
import { frame } from "@/lib/datatheater/playback/frame";
import { findSample } from "@/lib/datatheater/samples";
import { sampleBytes, tableFromText } from "./helpers";

const sample = (name: string) => gridToTable(parseCsvBytes(sampleBytes(name), name));
const types = (text: string) => profileTable(tableFromText(text)).candidates.map((c) => c.mapping.type);

describe("profiling", () => {
  it("normalizes headers for matching but keeps them for display", () => {
    expect(normalizeHeader("  Transfer_Date (UTC) ")).toBe("transfer date utc");
    expect(tableFromText("  Transfer_Date ,X\n1,2\n").columns[0].display).toBe("Transfer_Date");
  });

  it("suggests the event reading for the employee sample with all four roles", () => {
    const p = profileTable(sample("employee-activity.csv"));
    expect(p.status).toBe("candidates");
    expect(p.candidates.map((c) => c.mapping.type)).toEqual(["event"]);
    expect(p.candidates[0].mapping.roles).toEqual(findSample("employee")!.mapping.roles);
    expect(p.candidates[0].reasons[0]).toBe("“Employee”, “Activity”, and “Date” look like who did what, and when.");
  });

  it("maps renamed employee headers and produces the same facts as the sample", () => {
    const renamed = tableFromText(
      "When,Staffer,What,Team\n2026-01-01,Alice,Joined,Sales\n2026-01-02,Bob,Joined,Finance\n2026-01-05,Alice,Transferred,Research\n",
      "renamed.csv",
    );
    const suggested = profileTable(renamed).candidates[0].mapping;
    expect(suggested).toEqual({ type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } });
    const a = buildTheater("x", renamed, suggested);
    const b = buildTheater("x", sample("employee-activity.csv"), findSample("employee")!.mapping);
    if (!a.ok || !b.ok) throw new Error("build failed");
    expect(a.model.events.map((e) => e.caption)).toEqual(b.model.events.map((e) => e.caption));
    expect(frame(a.model, 2).activeContexts).toEqual(frame(b.model, 2).activeContexts);
  });

  it("offers both readings for trade data, relationship first, with the unit from the header", () => {
    const p = profileTable(sample("trade-connections.csv"));
    expect(p.candidates.map((c) => c.mapping.type)).toEqual(["relationship", "transaction"]);
    const rel = p.candidates[0];
    expect(rel.mapping).toEqual({
      type: "relationship",
      roles: { source: 1, target: 2, period: 0, weight: 3 },
      unit: { text: "crates", origin: "header" },
      directed: true,
    });
    expect(rel.reasons[0]).toContain("“Exporter” and “Importer” look like the two ends of a connection recorded per year");
  });

  it("suggests a transaction for the supplies ledger", () => {
    const p = profileTable(sample("supplies-ledger.csv"));
    expect(p.candidates[0].mapping).toEqual({ type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } });
    expect(p.candidates[0].reasons[0]).toBe("“Sender” and “Receiver” look like the two sides of a transfer.");
  });

  it("reads Partner A / Partner B as an undirected, undated relationship", () => {
    const p = profileTable(sample("partnerships.csv"));
    expect(p.candidates.map((c) => c.mapping)).toEqual([{ type: "relationship", roles: { source: 0, target: 1 }, directed: false }]);
    expect(p.candidates[0].stageDescription).toContain("the whole network is shown at once");
  });

  it("leaves opaque headers to manual mapping", () => {
    const p = profileTable(tableFromText("X1,X2\nAda,Grace\nGrace,Linus\n"));
    expect(p.status).toBe("unresolved");
    expect(p.candidates).toEqual([]);
  });

  it("calls a one-column name list unsupported", () => {
    const p = profileTable(tableFromText("Name\nAda\nGrace\n"));
    expect(p.status).toBe("unsupported");
  });

  it("reads a spending ledger as payments to the supplier, and asks for the payer when two columns could be it", () => {
    // The column layout of UK government "spend over £25,000" files.
    const p = profileTable(
      tableFromText(
        "Department family,Entity,Date,Expense type,Expense area,Supplier,Transaction number,Amount,Description\n" +
          "MoJ,HMPPS,04/03/2024,Staff,Agency,BROOK STREET UK LTD,202430869612,£60519.22,Agency staff\n",
      ),
    );
    const [top] = p.candidates;
    expect(top.mapping).toEqual({ type: "transaction", roles: { time: 2, receiver: 5, amount: 7 } });
    expect(top.reasons[0]).toBe("“Supplier” looks like one side of a transfer. Choose the column for Sender.");
    expect(top.reasons).toContain("Sender: no header reads like a sender, and 2 columns could fit (“Entity” and “Expense area”), so choose one.");
    // With only one column that could be the payer, it is suggested.
    const narrow = profileTable(tableFromText("Department family,Entity,Date,Supplier,Amount\nMoJ,HMPPS,04/03/2024,BROOK,£5\n"));
    expect(narrow.candidates[0].mapping.roles).toEqual({ time: 2, sender: 1, receiver: 3, amount: 4 });
  });

  it("never guesses roles in a wide table with many text columns, and says why a named column is skipped", () => {
    // Like a list of prize winners: one header says "year", one says "name", and that column is often blank.
    const rows = Array.from({ length: 10 }, (_, i) => `${i},First${i},Last${i},${1901 + i},${i % 2 ? "physics" : "chemistry"},${i % 3 ? "Uni" + i : ""},Town${i}`);
    const p = profileTable(tableFromText(`id,firstname,surname,year,category,name,city\n${rows.join("\n")}\n`));
    expect(p.status).toBe("unresolved");
    expect(p.candidates).toEqual([]);
  });

  it("skips a header match that is mostly blank for a required role, and explains it", () => {
    const p = profileTable(tableFromText("Date,Name,Action\n2026-01-01,,Joined\n2026-01-02,,Left\n2026-01-03,Ada,Joined\n"));
    // "Name" is blank in 2 of 3 records, so it is not the actor; no other column fits, so the actor is left open.
    expect(p.candidates[0].mapping).toEqual({ type: "event", roles: { time: 0, action: 2 } });
    expect(p.candidates[0].reasons).toContain("“Name” reads like an actor, but 2 of 3 records leave it blank, so it isn't suggested.");
  });

  it("splits camelCase headers into words", () => {
    expect(normalizeHeader("fromAccount")).toBe("from account");
    expect(normalizeHeader("bornCountryCode")).toBe("born country code");
    expect(normalizeHeader("HTTPStatus")).toBe("http status");
    expect(profileTable(tableFromText("txDate,fromAccount,toAccount,amountPaid\n2026-01-01,A,B,5\n")).candidates[0].mapping).toEqual({
      type: "transaction",
      roles: { time: 0, sender: 1, receiver: 2, amount: 3 },
    });
  });

  it("treats a buyer as the payer and a seller as the payee in a transaction, but keeps them for relationships", () => {
    const t = tableFromText("Date,Buyer,Seller,Amount\n2026-01-01,Ada,Bo,5\n");
    expect(profileTable(t).candidates.find((c) => c.mapping.type === "transaction")!.mapping.roles).toEqual({ time: 0, sender: 1, receiver: 2, amount: 3 });
    expect(profileTable(tableFromText("Year,Supplier,Buyer,Crates\n2024,Ada,Bo,5\n")).candidates[0].mapping).toMatchObject({
      type: "relationship",
      roles: { source: 1, target: 2 },
    });
  });

  it("does not treat Amount alone as a transaction", () => {
    expect(types("Amount,Note\n10,a\n20,b\n")).not.toContain("transaction");
  });

  it("classifies values: identifiers with leading zeros are labels", () => {
    const kinds = profileColumns(tableFromText("Id,Year,Day,Qty,Name\n0017,2024,2026-01-01,5,Ada\n0018,2025,2026-01-02,7,Bo\n"));
    expect(kinds.map((k) => k.kind)).toEqual(["label", "year", "date", "number", "label"]);
  });

  it("takes units from headers but not from generic words", () => {
    expect(unitFromHeader("Crates")).toEqual({ text: "crates", origin: "header" });
    expect(unitFromHeader("Amount (USD)")).toEqual({ text: "USD", origin: "header" });
    expect(unitFromHeader("Amount")).toBeUndefined();
    expect(unitFromHeader("Qty")).toBeUndefined();
    expect(unitFromHeader("Total Amount")).toBeUndefined();
    expect(unitFromHeader("amountPaid")).toBeUndefined();
  });

  it("is deterministic", () => {
    const t = sample("trade-connections.csv");
    expect(profileTable(t)).toEqual(profileTable(t));
  });
});
