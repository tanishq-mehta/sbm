import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { readSneRoster } from "../scripts/import_sne_parking.mjs";
import { createSneParkingStore } from "../server/sne-parking.mjs";
import { sneParkingWorkbook } from "../server/sne-parking-export.mjs";
import { createWorkbookBuffer, readWorkbookSheets } from "../server/xlsx.mjs";

const headers = [
  "CardNumber", "SangatName", "Gender", "Age", "MobileNumber", "AddressLine2", "AddressLine3", "City",
];
const row = ["12345.0", "Example Person", "F", "42.0", "9.87654321E9", "Line two", "", "Delhi"];
const application = {
  cardNumber: "00123",
  name: "New applicant",
  selfContact: "0123456789",
  otherContact: "0987654321",
  center: "Another center",
  transferStatus: "Pending",
};
const apply = { apply: true };
const edit = { apply: false };

function roster(rows) {
  return readSneRoster(createWorkbookBuffer({ sheetName: "Pusa Road", headers, rows }));
}

async function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const store = createSneParkingStore({ getSqlite: () => db });
  await store.migrate();
  return store;
}

test("the Pusa Road roster preserves contact digits and stays unapplied until Apply", async (t) => {
  const store = await setup(t);
  const records = roster([row]);
  assert.equal(await store.importRoster(records), 1);
  const original = await store.lookup(" 12345 ");
  assert.deepEqual(original, {
    cardNumber: "12345", name: "Example Person", appliedBy: "", gender: "F", age: "42",
    selfContact: "9876543210", otherContact: "", center: "Pusa Road", transferStatus: null,
    addressLine2: "Line two", addressLine3: "", city: "Delhi", appliedAt: null, updatedAt: null,
  });
  const details = await store.save({ ...original, city: "New Delhi" }, edit);
  assert.equal(details.appliedAt, null);
  assert.ok(details.updatedAt);
  assert.equal((await store.lookup("12345")).city, "New Delhi");
  assert.deepEqual(await store.listApplications(), []);
  await assert.rejects(store.save(original, apply), { statusCode: 409 });
  const saved = await store.save({ ...details, appliedBy: "  Example Helper  ", transferStatus: "Done" }, apply);
  assert.ok(saved.appliedAt);
  assert.equal(saved.appliedBy, "Example Helper");
  assert.equal(saved.otherContact, "");
  assert.equal(saved.updatedAt, details.updatedAt);
  assert.equal(saved.transferStatus, null);
  await store.migrate();
  assert.equal(await store.importRoster(records), 0);
  assert.deepEqual(await store.lookup("12345"), saved);
});

test("invalid and duplicate workbook rows fail before any import", () => {
  assert.throws(() => roster([row, row]), /Duplicate card number on row 3/);
  assert.throws(() => roster([["", ...row.slice(1)]]), /Missing card number/);
  assert.equal(roster([["00123", ...row.slice(1)]])[0].cardNumber, "00123");
});

test("new cards require name, self contact and a valid transfer unless Pusa Road", async (t) => {
  const store = await setup(t);
  for (const key of ["name", "cardNumber", "selfContact", "transferStatus"]) {
    await assert.rejects(store.save({ ...application, [key]: " " }, apply), { statusCode: 400 });
  }
  await assert.rejects(store.save({ ...application, transferStatus: "Closed" }, apply), { statusCode: 400 });
  await assert.rejects(store.save({ ...application, center: "", transferStatus: null }, apply), { statusCode: 400 });
  assert.equal(await store.lookup(application.cardNumber), null);
  const local = await store.save({ ...application, center: " pUsa   Road ", transferStatus: "" }, apply);
  assert.equal(local.center, "Pusa Road");
  assert.equal(local.transferStatus, null);
  await assert.rejects(store.save({ ...local, center: "Elsewhere" }, edit), { statusCode: 400 });
});

test("existing SQLite applications and dates survive the optional phone migration", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE sne_parking (
      card_number TEXT PRIMARY KEY, name TEXT, self_contact TEXT, other_contact TEXT,
      center TEXT, transfer_status TEXT, gender TEXT, age TEXT, address_line_2 TEXT,
      address_line_3 TEXT, city TEXT, applied_at TEXT, updated_at TEXT,
      CHECK (applied_at IS NULL OR trim(other_contact) <> '')
    );
    INSERT INTO sne_parking VALUES (
      '00123', 'Applicant', '0123', '0456', 'Other center', 'Pending', 'F', '55', 'B', '', 'Delhi',
      '2026-04-05T10:30:00.000Z', '2026-04-06T10:30:00.000Z'
    );
  `);
  const store = createSneParkingStore({ getSqlite: () => db });
  await store.migrate();
  const before = await store.lookup("00123");
  assert.equal(before.otherContact, "0456");
  assert.equal(before.appliedBy, "");
  assert.equal(before.updatedAt, "2026-04-06T10:30:00.000Z");
  const after = await store.save({ ...before, appliedBy: "Helper", otherContact: "" }, edit);
  assert.equal(after.appliedAt, "2026-04-05T10:30:00.000Z");
  assert.notEqual(after.updatedAt, before.updatedAt);
  assert.equal(after.otherContact, "");
  assert.equal(after.appliedBy, "Helper");
  await store.migrate();
  assert.deepEqual(await store.lookup("00123"), after);
});

test("the Applied and Pending transfers Excel files only include eligible active applications", async (t) => {
  const store = await setup(t);
  await store.importRoster(roster([row, ["22222", ...row.slice(1)]]));
  async function download(pendingOnly) {
    const records = await store.listApplications({ pendingOnly });
    const [sheet] = readWorkbookSheets(sneParkingWorkbook(records, { pendingOnly }));
    assert.equal(sheet.name, pendingOnly ? "Pending transfers" : "Applied");
    const [header, ...data] = sheet.rows;
    return data.map(({ values }) => Object.fromEntries(header.values.map((name, i) => [name, values[i]])));
  }
  assert.deepEqual(await download(false), []);
  await store.save({ cardNumber: "12345" }, apply);
  const pending = await store.save({ ...application, otherContact: undefined, appliedBy: "Helper" }, apply);
  await store.save({ ...application, cardNumber: "00456", transferStatus: "Raised" }, apply);
  await store.save({ ...application, cardNumber: "00789", transferStatus: "Done" }, apply);
  await store.save({ ...application, cardNumber: "00888", transferStatus: "Done" }, edit);
  await store.save({ ...application, cardNumber: "00999", transferStatus: "Pending" }, edit);
  const all = await download(false);
  assert.deepEqual(all.map((r) => r["Card number"]).sort(), ["00789", "12345"]);
  const transfers = await download(true);
  assert.equal(transfers.length, 1);
  const [entry] = transfers;
  assert.equal(entry["Card number"], "00123");
  assert.equal(entry["Self contact number"], "0123456789");
  assert.equal(entry["Other contact number"], "");
  assert.equal(entry["Applied by"], "Helper");
  assert.equal(entry["Transfer status"], "Pending");
  assert.equal(entry["Last updated date (IST)"], "");
  const excelTime = Date.UTC(1899, 11, 30) + Number(entry["Applied date (IST)"]) * 86_400_000;
  assert.equal(Math.round(excelTime), Date.parse(pending.appliedAt) + 330 * 60_000);
  const raised = await store.save({ ...pending, transferStatus: "Raised" }, edit);
  assert.deepEqual(await download(true), []);
  assert.deepEqual(await download(false), all);
  const done = await store.save({ ...raised, transferStatus: "Done" }, edit);
  assert.equal((await download(false)).length, 3);
  assert.deepEqual(await download(true), []);
  await store.deleteApplication(done);
  assert.deepEqual(await download(false), all);
  assert.deepEqual(await download(true), []);
});

test("new cards can be saved without applying, then applied, withdrawn and reapplied", async (t) => {
  const store = await setup(t);
  const draft = await store.save({ ...application, newCard: true, appliedAt: "1990-01-01" }, edit);
  assert.equal(draft.appliedAt, null);
  assert.ok(draft.updatedAt);
  assert.deepEqual(await store.lookup(application.cardNumber), draft);
  assert.deepEqual(await store.listApplications({ pendingOnly: true }), []);
  await assert.rejects(store.deleteApplication(draft), { statusCode: 404 });
  await assert.rejects(store.save({ ...application, newCard: true }, edit), { statusCode: 409 });
  const submitted = await store.save({ ...draft, appliedBy: "Helper" }, apply);
  assert.ok(submitted.appliedAt);
  assert.deepEqual(await store.listApplications({ pendingOnly: true }), [submitted]);
  await assert.rejects(store.save({ ...draft, name: "Stale" }, edit), { statusCode: 409 });
  const card = await store.deleteApplication(submitted);
  assert.equal(card.appliedAt, null);
  assert.equal(card.appliedBy, "");
  assert.ok(card.updatedAt);
  for (const key of Object.keys(application)) assert.equal(card[key], application[key]);
  assert.deepEqual(await store.lookup(application.cardNumber), card);
  assert.deepEqual(await store.listApplications({ pendingOnly: true }), []);
  assert.deepEqual(await store.listApplications(), []);
  await assert.rejects(store.deleteApplication(submitted), { statusCode: 404 });
  await assert.rejects(store.save({ ...submitted, city: "Stale" }, edit), { statusCode: 409 });
  const reapplied = await store.save({ ...card, transferStatus: "Done" }, apply);
  assert.ok(reapplied.appliedAt);
  assert.deepEqual(await store.listApplications(), [reapplied]);
  assert.deepEqual(await store.listApplications({ pendingOnly: true }), []);
});

test("deletion verifies the version and keeps every imported profile field", async (t) => {
  const store = await setup(t);
  await store.importRoster(roster([row]));
  const submitted = await store.save({ cardNumber: "12345", appliedBy: "Helper" }, apply);
  const edited = await store.save({ ...submitted, otherContact: "0110" }, edit);
  await assert.rejects(store.deleteApplication({ cardNumber: "12345" }), { statusCode: 409 });
  await assert.rejects(store.deleteApplication(submitted), { statusCode: 409 });
  assert.deepEqual(await store.lookup("12345"), edited);
  const remaining = await store.deleteApplication(edited);
  assert.deepEqual(remaining, { ...edited, appliedAt: null, appliedBy: "", updatedAt: remaining.updatedAt });
  assert.deepEqual(await store.listApplications(), []);
  assert.deepEqual(await store.lookup("12345"), remaining);
});

test("edits preserve applied date, detect stale saves and update only on real changes", async (t) => {
  const store = await setup(t);
  const first = await store.save({ ...application, appliedAt: "1999-01-01", updatedAt: "1999-01-01" }, apply);
  assert.notEqual(first.appliedAt, "1999-01-01");
  assert.equal(first.updatedAt, null);
  assert.equal(await store.lookup("123"), null);
  await assert.rejects(store.save(application, apply), { statusCode: 409 });
  assert.deepEqual(await store.save(first, edit), first);
  const raised = await store.save({ ...first, transferStatus: "Raised" }, edit);
  assert.ok(raised.updatedAt);
  assert.equal(raised.appliedAt, first.appliedAt);
  await assert.rejects(store.save({ ...first, name: "Outdated" }, edit), { statusCode: 409 });
  const done = await store.save({ ...raised, transferStatus: "Done" }, edit);
  assert.equal(done.transferStatus, "Done");
  const local = await store.save({ ...done, center: "Pusa Road", name: "Updated" }, edit);
  assert.equal(local.transferStatus, null);
  assert.equal(local.appliedAt, first.appliedAt);
  assert.deepEqual(await store.lookup(application.cardNumber), local);
});
