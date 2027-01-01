import { isPusaRoad, pusaRoad, transferStatuses } from "../shared/sne-parking.mjs";

const fields = {
  cardNumber: "card_number",
  name: "name",
  appliedBy: "applied_by",
  selfContact: "self_contact",
  otherContact: "other_contact",
  center: "center",
  transferStatus: "transfer_status",
  gender: "gender",
  age: "age",
  addressLine2: "address_line_2",
  addressLine3: "address_line_3",
  city: "city",
};
const columns = Object.values(fields);
const keys = Object.keys(fields);

function schema(postgres) {
  const timestamp = postgres ? "TIMESTAMPTZ" : "TEXT";
  const createTable = `
    CREATE TABLE IF NOT EXISTS sne_parking (
      card_number TEXT NOT NULL PRIMARY KEY CHECK (trim(card_number) <> ''),
      name TEXT NOT NULL CHECK (trim(name) <> ''),
      applied_by TEXT NOT NULL DEFAULT '',
      self_contact TEXT NOT NULL CHECK (trim(self_contact) <> ''),
      other_contact TEXT NOT NULL DEFAULT '',
      center TEXT NOT NULL,
      transfer_status TEXT,
      gender TEXT NOT NULL DEFAULT '',
      age TEXT NOT NULL DEFAULT '',
      address_line_2 TEXT NOT NULL DEFAULT '',
      address_line_3 TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      applied_at ${timestamp},
      updated_at ${timestamp},
      CHECK ((center = 'Pusa Road' AND transfer_status IS NULL) OR
             (center <> 'Pusa Road' AND transfer_status IS NOT NULL
              AND transfer_status IN ('Pending', 'Raised', 'Done')))
    )`;
  // Supabase exposes public tables through its data API. Only the server should access the roster.
  return postgres ? `
    DO $$
    DECLARE
      phone_check name;
    BEGIN
      IF to_regclass('sne_parking') IS NULL THEN
        ${createTable};
        ALTER TABLE sne_parking ENABLE ROW LEVEL SECURITY;
      ELSE
        IF NOT EXISTS (
          SELECT 1 FROM pg_attribute WHERE attrelid = 'sne_parking'::regclass
            AND attname = 'applied_by' AND NOT attisdropped
        ) THEN
          ALTER TABLE sne_parking ADD COLUMN IF NOT EXISTS applied_by TEXT NOT NULL DEFAULT '';
        END IF;
        -- The original two-column check was unnamed. Find it by the columns it checks.
        SELECT conname INTO phone_check FROM pg_constraint
        WHERE conrelid = 'sne_parking'::regclass AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%applied_at%'
          AND pg_get_constraintdef(oid) LIKE '%other_contact%';
        IF phone_check IS NOT NULL THEN
          EXECUTE format('ALTER TABLE sne_parking DROP CONSTRAINT IF EXISTS %I', phone_check);
        END IF;
      END IF;
    END $$` : createTable;
}

function migrateSqlite(db) {
  db.exec(schema(false));
  if (db.prepare("PRAGMA table_info(sne_parking)").all().some((column) => column.name === "applied_by")) return;

  // SQLite cannot drop a CHECK constraint in place. Copy all original fields and dates atomically.
  const previous = [...columns.filter((name) => name !== "applied_by"), "applied_at", "updated_at"].join(", ");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      ALTER TABLE sne_parking RENAME TO sne_parking_previous;
      ${schema(false)};
      INSERT INTO sne_parking (${previous}) SELECT ${previous} FROM sne_parking_previous;
      DROP TABLE sne_parking_previous;
      COMMIT;
    `);
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function error(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function text(value) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function cardKey(value) {
  const card = text(value).toUpperCase();
  if (!card) throw error(400, "Card number is required.");
  return card;
}

function cleanRecord(input) {
  const record = Object.fromEntries(keys.map((key) => [key, text(input[key])]));
  record.cardNumber = cardKey(record.cardNumber);
  if (!record.name) throw error(400, "Name is required.");
  if (!record.selfContact) throw error(400, "Self contact number is required.");
  if (isPusaRoad(record.center)) {
    record.center = pusaRoad;
    record.transferStatus = null;
  } else if (!transferStatuses.includes(record.transferStatus)) {
    throw error(400, "Select Pending, Raised or Done for the transfer status.");
  }
  return record;
}

function fromRow(row) {
  if (!row) return null;
  const record = Object.fromEntries(keys.map((key) => [key, row[fields[key]]]));
  record.appliedAt = row.applied_at ? new Date(row.applied_at).toISOString() : null;
  record.updatedAt = row.updated_at ? new Date(row.updated_at).toISOString() : null;
  return record;
}

export function createSneParkingStore({ getPool, getSqlite }) {
  async function migrate() {
    if (getPool) await getPool().query(schema(true));
    else migrateSqlite(getSqlite());
  }

  // Use positional parameters for both drivers. All SQL here is static except for placeholders.
  async function query(sql, values) {
    if (getPool) {
      let index = 0;
      return getPool().query(sql.replace(/\?/g, () => `$${++index}`), values);
    }
    const rows = getSqlite().prepare(sql).all(...values);
    return { rows, rowCount: rows.length };
  }

  async function lookup(cardNumber) {
    const result = await query("SELECT * FROM sne_parking WHERE card_number = ?", [cardKey(cardNumber)]);
    return fromRow(result.rows[0]);
  }

  async function listApplications({ pendingOnly = false } = {}) {
    const eligibility = pendingOnly
      ? "transfer_status = 'Pending'"
      : "(center = 'Pusa Road' OR transfer_status = 'Done')";
    const { rows } = await query(`
      SELECT * FROM sne_parking
      WHERE applied_at IS NOT NULL AND ${eligibility}
      ORDER BY applied_at, card_number
    `, []);
    return rows.map(fromRow);
  }

  async function save(input, { apply }) {
    const card = cardKey(input?.cardNumber);
    const existing = await lookup(card);
    if (apply && existing?.appliedAt) throw error(409, "Already applied. Look up this card again.");
    if (existing && (
      input.newCard === true ||
      (Object.hasOwn(input, "appliedAt") && input.appliedAt !== existing.appliedAt) ||
      (Object.hasOwn(input, "updatedAt") && input.updatedAt !== existing.updatedAt)
    )) {
      throw error(409, "This card changed. Look it up again.");
    }

    const record = cleanRecord({ ...existing, ...input });
    if (!apply && existing && keys.every((key) => record[key] === existing[key])) return existing;

    const now = new Date().toISOString();
    const resultDate = apply ? "applied_at" : "updated_at";
    let result;
    if (!existing) {
      result = await query(`
        INSERT INTO sne_parking (${columns.join(", ")}, ${resultDate})
        VALUES (${keys.map(() => "?").join(", ")}, ?)
        ON CONFLICT (card_number) DO NOTHING RETURNING *
      `, [...keys.map((key) => record[key]), now]);
    } else {
      result = await query(`
        UPDATE sne_parking
        SET ${columns.slice(1).map((col) => `${col} = ?`).join(", ")}, ${resultDate} = ?
        WHERE card_number = ? AND applied_at IS NOT DISTINCT FROM ? AND updated_at IS NOT DISTINCT FROM ?
        RETURNING *
      `, [...keys.slice(1).map((key) => record[key]), now, card, existing.appliedAt, existing.updatedAt]);
    }
    if (!result.rowCount) throw error(409, "This card changed. Look it up again.");
    return fromRow(result.rows[0]);
  }

  async function deleteApplication(input) {
    const card = cardKey(input?.cardNumber);
    const existing = await lookup(card);
    if (!existing?.appliedAt) throw error(404, "There is no application for this card.");
    if (input.appliedAt !== existing.appliedAt || input.updatedAt !== existing.updatedAt) {
      throw error(409, "This application changed. Look up the card again before deleting.");
    }

    // Withdraw only the application. Keep the card, contact details and transfer status.
    const result = await query(`
      UPDATE sne_parking
      SET applied_at = NULL, applied_by = '', updated_at = ?
      WHERE card_number = ? AND applied_at = ? AND updated_at IS NOT DISTINCT FROM ?
      RETURNING *
    `, [new Date().toISOString(), card, existing.appliedAt, existing.updatedAt]);
    if (!result.rowCount) throw error(409, "This application changed. Look up the card again before deleting.");
    return fromRow(result.rows[0]);
  }

  async function importRoster(records) {
    if (!records.length) return 0;
    // A single insert is atomic. Never change a card that has already been imported or edited.
    const result = await query(`
      INSERT INTO sne_parking
        (card_number, name, self_contact, gender, age, address_line_2, address_line_3, city, center)
      VALUES ${records.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, 'Pusa Road')").join(", ")}
      ON CONFLICT (card_number) DO NOTHING RETURNING card_number
    `, records.flatMap((row) => [
      cardKey(row.cardNumber), row.name, row.selfContact, row.gender, row.age,
      row.addressLine2, row.addressLine3, row.city,
    ]));
    return result.rowCount;
  }

  return { migrate, lookup, listApplications, save, deleteApplication, importRoster };
}
