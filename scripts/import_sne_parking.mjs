import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { readWorkbookSheets } from "../server/xlsx.mjs";
import { pusaRoad } from "../shared/sne-parking.mjs";

const headers = {
  cardNumber: "CardNumber",
  name: "SangatName",
  gender: "Gender",
  age: "Age",
  selfContact: "MobileNumber",
  addressLine2: "AddressLine2",
  addressLine3: "AddressLine3",
  city: "City",
};

function cellText(value) {
  const raw = (value || "").trim();
  // The roster uses Excel numbers like 12345.0 and 9.87654321E9.
  // Leave plain text identifiers (including leading zeroes) intact.
  if (/^\d+(?:\.\d+)?e[+-]?\d+$/i.test(raw) && Number.isSafeInteger(Number(raw))) {
    return String(Number(raw));
  }
  return raw.replace(/^(\d+)\.0+$/, "$1");
}

export function readSneRoster(buffer) {
  const sheet = readWorkbookSheets(buffer).find((item) => item.name.trim() === pusaRoad);
  if (!sheet?.rows.length) throw new Error("The Pusa Road worksheet is missing or empty.");
  const [header, ...rows] = sheet.rows;
  const indices = Object.entries(headers).map(([key, label]) => {
    const index = header.values.findIndex((value) => value?.trim() === label);
    if (index === -1) throw new Error(`Missing column ${label}.`);
    return [key, index];
  });

  const cards = new Set();
  const records = [];
  for (const row of rows) {
    if (!row.values.some((value) => value?.trim())) continue;
    const record = Object.fromEntries(indices.map(([key, index]) => [key, cellText(row.values[index])]));
    const card = record.cardNumber.toUpperCase();
    if (!card || !record.name || !record.selfContact) {
      throw new Error(`Missing card number, name or mobile number on row ${row.rowNumber}.`);
    }
    if (cards.has(card)) throw new Error(`Duplicate card number on row ${row.rowNumber}.`);
    cards.add(card);
    records.push(record);
  }
  if (!records.length) throw new Error("No cards found in the Pusa Road worksheet.");
  return records;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const filename = process.argv[2];
  if (!filename) throw new Error("Usage: npm run import:sne -- <workbook.xlsx>");
  const records = readSneRoster(fs.readFileSync(filename));
  const { closeDatabase, databaseProvider, sneParking } = await import("../server/database.mjs");
  try {
    // Avoid running the unrelated badge migrations or reseed against a populated database.
    await sneParking.migrate();
    const inserted = await sneParking.importRoster(records);
    console.log(`SNE parking (${databaseProvider}): ${inserted} inserted, ${records.length - inserted} existing cards unchanged.`);
  } finally {
    await closeDatabase();
  }
}
