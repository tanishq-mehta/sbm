import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import {
  formatAttendanceDateFromIso,
  normalizeAttendanceBadge,
  normalizeAttendanceDate,
} from "./attendance.mjs";
import { loadEnvFile } from "./env.mjs";
import { createSneParkingStore } from "./sne-parking.mjs";

loadEnvFile();

const require = createRequire(import.meta.url);
const { Pool } = pg;
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "data");
const dbPath = process.env.DB_PATH || path.join(dataDir, "users.sqlite");
const fieldsPath = path.join(dataDir, "fields.json");
const seedPath = path.join(dataDir, "people-seed.json");
const dropdownOptionsPath = path.join(dataDir, "dropdown-options.json");
const locationOptionsPath = path.join(dataDir, "location-options.json");
const sbmExportFieldsPath = path.join(dataDir, "sbm-export-fields.json");

export const fields = JSON.parse(fs.readFileSync(fieldsPath, "utf8"));
export const searchableFields = ["All fields", ...fields];
export const sbmExportFields = fs.existsSync(sbmExportFieldsPath)
  ? JSON.parse(fs.readFileSync(sbmExportFieldsPath, "utf8"))
  : [];
export const dropdownOptions = fs.existsSync(dropdownOptionsPath)
  ? JSON.parse(fs.readFileSync(dropdownOptionsPath, "utf8"))
  : {};
export const locationOptions = fs.existsSync(locationOptionsPath)
  ? JSON.parse(fs.readFileSync(locationOptionsPath, "utf8"))
  : { states: [], districtsByState: {}, citiesByStateDistrict: {} };
export const databaseProvider = process.env.DATABASE_URL ? "postgres" : "sqlite";
export const sneParking = createSneParkingStore(databaseProvider === "postgres" ? { getPool } : { getSqlite });
const emailField = "Email Id";
const serialField = "S No";
const badgeField = "Badge no.";
const ecNumberField = "EC No.";
const statusField = "Status";
const birthDateField = "Birth Date";
const enrollmentDateField = "Date of Enrollment/ Date of Badge";
const attendanceField = "Attendance";
const lastAttendedDateField = "Last Attended Date";
const conditionField = "Condition";
const initiatedField = "Is Initiated";
const verificationField = "Verification Status";
const genderField = "Gender";
const fatherNameField = "Father Name";
const localCentreField = "Sewa Dept - Local Centre";
const majorCentreField = "Sewa Dept - Major Centre";
const verificationOptions = ["None", "Verification Done", "Rectification Done"];
const statusOptions = ["PERMANENT", "OPEN", "ELDERLY", "NEW", "NI", "ESS", "VSS"];
const conditionOptions = ["Active", "Inactive", "Cancelled", "Transferred", "Withdrawn", "Expired"];
const initiatedOptions = ["Yes", "No"];
const elderlyAlertResolvedStatuses = new Set(["ELDERLY", "ESS"]);
const fatherNameNoiseWords = new Set(["DR", "LATE", "LT", "MISS", "MR", "MRS", "MS", "SH", "SHRI", "SMT", "SR"]);
const dateFields = new Set([birthDateField, "Initiation Date", enrollmentDateField, lastAttendedDateField]);
const departmentFields = new Set([localCentreField, majorCentreField]);
const placeholderTextFields = new Set(["Profession", "Educational Qualification"]);
const placeholderTextValues = new Set([
  "na",
  "nill",
  "nil",
  "none",
  "no",
  "notapplicable",
  "notappicable",
  "notaplicable",
  "notavailable",
  "notavaliable",
  "notavail",
  "notgiven",
  "notknown",
  "notmentioned",
  "notprovided",
  "unknown",
]);
const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const dataQualityGroups = [
  {
    key: "pending",
    label: "None / blank verification",
    statuses: new Set(["None", ""]),
  },
  {
    key: "completed",
    label: "Rectification Done / Verification Done",
    statuses: new Set(["Rectification Done", "Verification Done"]),
  },
];
const dataQualityIssueTypes = [
  { key: "mismatch", label: "Mismatching" },
  { key: "blank", label: "Blank" },
];
const notAttendedBadgeGroups = [
  { key: "EC", label: "Open sewadars", prefix: "EC" },
  { key: "PR", label: "Permanent sewadars", prefix: "PR" },
];
const dataQualityFields = [
  {
    key: "skills",
    label: "Skills",
    fields: ["Skills - 1", "Skills - 2"],
    blankLabel: "Skills - 1 / Skills - 2",
  },
  {
    key: "profession",
    label: "Profession",
    fields: ["Profession"],
  },
  {
    key: "qualification",
    label: "Qualification",
    fields: ["Educational Qualification"],
  },
  {
    key: "majorCentre",
    label: "Major Centre",
    fields: ["Sewa Dept - Major Centre"],
  },
  {
    key: "condition",
    label: "Condition",
    fields: [conditionField],
  },
  {
    key: "photo",
    label: "Photo",
    fields: ["Photo"],
  },
  {
    key: "state",
    label: "State",
    fields: ["State"],
  },
  {
    key: "city",
    label: "City",
    fields: ["City"],
  },
  {
    key: "district",
    label: "District",
    fields: ["District"],
  },
];
const dataQualityGroupByStatus = new Map(
  dataQualityGroups.flatMap((group) =>
    [...group.statuses].map((status) => [status, group])
  )
);
const blankMajorCentreDepartmentKeys = new Set([
  "ACCOUNTS",
  "BAAL PATHI",
  "I.T.",
  "IT",
  "LANGAR",
  "OFFICE",
  "PURCHASE",
  "ZONAL OFFICE",
]);
const directMajorCentreDepartmentMappings = new Map([
  ["ADMINISTRATION", "ADMINISTRATION"],
  ["AUDIO-VISUAL", "AUDIO-VISUAL"],
  ["AUDIOVISUAL", "AUDIO-VISUAL"],
  ["BAAL SATSANG", "PANDAL"],
  ["BAV", "PANDAL"],
  ["CANTEEN", "CANTEEN"],
  ["COUPON", "COUPON"],
  ["ELECTRIC", "ELECTRIC"],
  ["ENGLISH SATSANG", "PANDAL"],
  ["FOREIGNERS RECEPTION", "SEWA COLLECTION"],
  ["GUEST HOUSE", "SEWA COLLECTION"],
  ["MEDICAL", "MEDICAL"],
  ["MAINTENANCE", "SECURITY"],
  ["PAINTING", "SECURITY"],
  ["PANDAL", "PANDAL"],
  ["PATHI", "PATHI"],
  ["SANITATION", "SANITATION"],
  ["SECURITY", "SECURITY"],
  ["SEWA COLLECTION", "SEWA COLLECTION"],
  ["SEWA SAMITI", "SEWA SAMITI"],
  ["TRAFFIC", "TRAFFIC"],
  ["WATER", "WATER"],
]);

let dataQualityOptionSetsCache;

let sqliteDb;
let pgPool;
let initialized = false;

export async function initializeDatabase({ seedIfEmpty = true } = {}) {
  if (initialized) return;

  if (databaseProvider === "postgres") {
    await migratePostgres();
    if (seedIfEmpty) {
      const { rows } = await getPool().query("SELECT COUNT(*)::int AS total FROM people");
      if (rows[0].total === 0) await seedPostgres();
    }
  } else {
    migrateSqlite();
    if (seedIfEmpty) {
      const count = getSqlite().prepare("SELECT COUNT(*) AS total FROM people").get().total;
      if (count === 0) seedSqlite();
    }
  }

  await sneParking.migrate();
  initialized = true;
}

export async function closeDatabase() {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
  initialized = false;
}

export async function checkDatabaseConnection() {
  if (databaseProvider === "postgres") {
    await getPool().query("SELECT 1");
    return;
  }

  getSqlite().prepare("SELECT 1").get();
}

export async function reseedDatabase() {
  await initializeDatabase({ seedIfEmpty: false });

  if (databaseProvider === "postgres") {
    await getPool().query("TRUNCATE TABLE people RESTART IDENTITY CASCADE");
    await seedPostgres();
    return;
  }

  const db = getSqlite();
  db.exec("DELETE FROM audit_logs");
  db.exec("DELETE FROM people");
  db.exec("DELETE FROM sqlite_sequence WHERE name = 'people'");
  db.exec("DELETE FROM sqlite_sequence WHERE name = 'audit_logs'");
  seedSqlite();
}

export async function cleanEmailValues(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const requestedBatchSize = Number(options.batchSize);
  const dryRun = Boolean(options.dryRun);

  if (databaseProvider === "postgres") {
    const { rows } = await getPool().query("SELECT id, full_name, badge_no, data FROM people");
    const updates = [];
    for (const row of rows) {
      const original = row.data?.[emailField] || "";
      const cleaned = sanitizeEmailValue(original);
      if (cleaned !== original) {
        updates.push({
          id: row.id,
          name: row.full_name || "",
          badgeNo: row.badge_no || "",
          oldEmail: original,
          email: cleaned,
        });
      }
    }

    const selectedUpdates = emailCleanupBatch(updates, requestedBatchSize);
    if (dryRun) {
      return emailCleanupResult(updates.length, 0, options.returnSummary, updates);
    }

    let updated = 0;
    for (let start = 0; start < selectedUpdates.length; start += 200) {
      const batch = selectedUpdates.slice(start, start + 200);
      const values = [];
      const placeholders = batch.map((row, index) => {
        const offset = index * 2;
        values.push(row.id, row.email);
        return `($${offset + 1}::bigint, $${offset + 2}::text)`;
      });
      await getPool().query(
        `
          UPDATE people AS p
          SET data = jsonb_set(p.data, '{Email Id}', to_jsonb(v.email), true),
              updated_at = NOW()
          FROM (VALUES ${placeholders.join(", ")}) AS v(id, email)
          WHERE p.id = v.id
        `,
        values
      );
      updated += batch.length;
    }
    return emailCleanupResult(updates.length, updated, options.returnSummary);
  }

  const db = getSqlite();
  const rows = db.prepare("SELECT id, full_name, badge_no, data FROM people").all();
  const update = db.prepare("UPDATE people SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
  const updates = [];
  for (const row of rows) {
    const data = JSON.parse(row.data);
    const original = data[emailField] || "";
    const cleaned = sanitizeEmailValue(original);
    if (cleaned === original) continue;
    updates.push({
      id: row.id,
      name: row.full_name || "",
      badgeNo: row.badge_no || "",
      oldEmail: original,
      email: cleaned,
      data,
    });
  }

  const selectedUpdates = emailCleanupBatch(updates, requestedBatchSize);
  if (dryRun) {
    return emailCleanupResult(updates.length, 0, options.returnSummary, updates);
  }

  db.exec("BEGIN");
  try {
    for (const row of selectedUpdates) {
      const data = row.data;
      const cleaned = row.email;
      data[emailField] = cleaned;
      update.run(JSON.stringify(data), row.id);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return emailCleanupResult(updates.length, selectedUpdates.length, options.returnSummary);
}

export async function normalizePersonCoreFields(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const changedBy = normalizeChangedBy(options.changedBy || "system-person-core-normalization");
  const requestedBatchSize = Number(options.batchSize);
  const dryRun = Boolean(options.dryRun);
  const people = (await getAllPersonRows()).map(rowToPerson);
  const updates = personCoreFieldUpdates(people);
  const selectedUpdates = personCoreFieldBatch(updates, requestedBatchSize);

  if (dryRun) {
    return personCoreFieldCleanupResult(updates, 0, options.returnSummary);
  }

  if (databaseProvider === "postgres" && selectedUpdates.length) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await applyPersonUpdateBatchPostgres(client, selectedUpdates, changedBy);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else if (selectedUpdates.length) {
    const db = getSqlite();
    const updatePersonRecord = db.prepare(`
      UPDATE people
      SET full_name = ?,
          badge_no = ?,
          department = ?,
          phone_number = ?,
          data = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND deleted_at IS NULL
    `);
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
      VALUES (?, ?, ?, ?, 'update', ?)
    `);

    db.exec("BEGIN");
    try {
      for (const update of selectedUpdates) {
        updatePersonRecord.run(
          update.summary.fullName,
          update.summary.badgeNo,
          update.summary.department,
          update.summary.phoneNumber,
          JSON.stringify(update.data),
          update.person.id
        );
        insertAudit.run(
          update.person.id,
          update.summary.fullName,
          update.summary.badgeNo,
          changedBy,
          JSON.stringify(update.change)
        );
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return personCoreFieldCleanupResult(updates, selectedUpdates.length, options.returnSummary);
}

export async function cleanPlaceholderTextValues(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const requestedBatchSize = Number(options.batchSize);
  const dryRun = Boolean(options.dryRun);

  if (databaseProvider === "postgres") {
    const { rows } = await getPool().query("SELECT id, full_name, badge_no, data FROM people");
    const updates = placeholderTextUpdates(rows.map(rowToPerson));
    const selectedUpdates = placeholderTextCleanupBatch(updates, requestedBatchSize);

    if (dryRun) {
      return placeholderTextCleanupResult(updates.length, 0, options.returnSummary, updates);
    }

    for (let start = 0; start < selectedUpdates.length; start += 200) {
      const batch = selectedUpdates.slice(start, start + 200);
      const values = [];
      const placeholders = batch.map((row, index) => {
        const offset = index * 2;
        values.push(row.person.id, row.data);
        return `($${offset + 1}::bigint, $${offset + 2}::jsonb)`;
      });
      await getPool().query(
        `
          UPDATE people AS p
          SET data = v.data,
              updated_at = NOW()
          FROM (VALUES ${placeholders.join(", ")}) AS v(id, data)
          WHERE p.id = v.id
        `,
        values
      );
    }

    return placeholderTextCleanupResult(updates.length, selectedUpdates.length, options.returnSummary);
  }

  const db = getSqlite();
  const rows = db.prepare("SELECT id, full_name, badge_no, data FROM people").all();
  const updates = placeholderTextUpdates(rows.map(rowToPerson));
  const selectedUpdates = placeholderTextCleanupBatch(updates, requestedBatchSize);

  if (dryRun) {
    return placeholderTextCleanupResult(updates.length, 0, options.returnSummary, updates);
  }

  const update = db.prepare("UPDATE people SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
  db.exec("BEGIN");
  try {
    for (const row of selectedUpdates) {
      update.run(JSON.stringify(row.data), row.person.id);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return placeholderTextCleanupResult(updates.length, selectedUpdates.length, options.returnSummary);
}

export async function importStatusValues(rows = [], options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const requestedBatchSize = Number(options.batchSize);
  const dryRun = Boolean(options.dryRun);
  const sourceRows = normalizeStatusImportRows(rows);
  const source = dedupeStatusImportRows(sourceRows);
  const people = (await getAllPersonRows()).map(rowToPerson);
  const peopleByBadge = peopleByBadgeKey(people);
  const plan = buildStatusImportPlan(source.rows, peopleByBadge);
  const selectedUpdates = statusImportBatch(plan.updates, requestedBatchSize);

  if (dryRun) {
    return statusImportResult(plan, 0, source, options.returnSummary);
  }

  if (databaseProvider === "postgres" && selectedUpdates.length) {
    for (let start = 0; start < selectedUpdates.length; start += 200) {
      const batch = selectedUpdates.slice(start, start + 200);
      const values = [];
      const placeholders = batch.map((entry, index) => {
        const offset = index * 2;
        values.push(entry.person.id, entry.newStatus);
        return `($${offset + 1}::bigint, $${offset + 2}::text)`;
      });
      await getPool().query(
        `
          UPDATE people AS p
          SET data = jsonb_set(p.data, '{Status}', to_jsonb(v.status), true),
              updated_at = NOW()
          FROM (VALUES ${placeholders.join(", ")}) AS v(id, status)
          WHERE p.id = v.id
        `,
        values
      );
    }
  } else if (selectedUpdates.length) {
    const db = getSqlite();
    const update = db.prepare("UPDATE people SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
    db.exec("BEGIN");
    try {
      for (const entry of selectedUpdates) {
        const data = { ...(entry.person.data || {}), [statusField]: entry.newStatus };
        update.run(JSON.stringify(data), entry.person.id);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return statusImportResult(plan, selectedUpdates.length, source, options.returnSummary);
}

export async function applyAttendanceRows(rows = [], options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const changedBy = normalizeChangedBy(options.changedBy || "attendance-upload");
  const sourceRows = normalizeAttendanceImportRows(rows);
  const people = (await getAllPersonRows()).map(rowToPerson);
  const peopleByBadge = peopleByAttendanceBadgeKey(people);
  const plan = buildAttendanceImportPlan(sourceRows, peopleByBadge);

  if (databaseProvider === "postgres" && plan.updates.length) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      for (let start = 0; start < plan.updates.length; start += 200) {
        await applyPersonUpdateBatchPostgres(client, plan.updates.slice(start, start + 200), changedBy);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else if (plan.updates.length) {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      applyPersonUpdateBatchSqlite(db, plan.updates, changedBy);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return attendanceImportResult(plan);
}

export async function mapMajorCentresFromDepartments(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const changedBy = normalizeChangedBy(options.changedBy || "system-major-centre-mapping");
  const requestedBatchSize = Number(options.batchSize);
  const dryRun = Boolean(options.dryRun);
  const prOnly = options.prOnly !== false;
  const people = (await getAllPersonRows())
    .map(rowToPerson)
    .filter((person) => !prOnly || isPrBadgePerson(person));
  const plan = buildMajorCentreMappingPlan(people);
  const selectedUpdates = majorCentreMappingBatch(plan.updates, requestedBatchSize);

  if (dryRun) {
    return majorCentreMappingResult(plan, 0, {
      returnSummary: options.returnSummary,
      prOnly,
    });
  }

  if (databaseProvider === "postgres" && selectedUpdates.length) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await applyPersonUpdateBatchPostgres(client, selectedUpdates, changedBy);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else if (selectedUpdates.length) {
    const db = getSqlite();
    const updatePersonRecord = db.prepare(`
      UPDATE people
      SET full_name = ?,
          badge_no = ?,
          department = ?,
          phone_number = ?,
          data = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND deleted_at IS NULL
    `);
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
      VALUES (?, ?, ?, ?, 'update', ?)
    `);

    db.exec("BEGIN");
    try {
      for (const update of selectedUpdates) {
        updatePersonRecord.run(
          update.summary.fullName,
          update.summary.badgeNo,
          update.summary.department,
          update.summary.phoneNumber,
          JSON.stringify(update.data),
          update.person.id
        );
        insertAudit.run(
          update.person.id,
          update.summary.fullName,
          update.summary.badgeNo,
          changedBy,
          JSON.stringify(update.change)
        );
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return majorCentreMappingResult(plan, selectedUpdates.length, {
    returnSummary: options.returnSummary,
    prOnly,
  });
}

export async function normalizeVerificationValues() {
  await initializeDatabase({ seedIfEmpty: false });

  if (databaseProvider === "postgres") {
    const { rows } = await getPool().query("SELECT id, data FROM people");
    const batchSize = 200;
    const updates = [];
    for (const row of rows) {
      const original = row.data?.[verificationField] || "";
      const cleaned = normalizeVerificationValue(original);
      if (cleaned !== original) updates.push({ id: row.id, status: cleaned });
    }

    let updated = 0;
    for (let start = 0; start < updates.length; start += batchSize) {
      const batch = updates.slice(start, start + batchSize);
      const values = [];
      const placeholders = batch.map((row, index) => {
        const offset = index * 2;
        values.push(row.id, row.status);
        return `($${offset + 1}::bigint, $${offset + 2}::text)`;
      });
      await getPool().query(
        `
          UPDATE people AS p
          SET data = jsonb_set(p.data, '{Verification Status}', to_jsonb(v.status), true),
              updated_at = NOW()
          FROM (VALUES ${placeholders.join(", ")}) AS v(id, status)
          WHERE p.id = v.id
        `,
        values
      );
      updated += batch.length;
    }
    return updated;
  }

  const db = getSqlite();
  const rows = db.prepare("SELECT id, data FROM people").all();
  const update = db.prepare("UPDATE people SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
  let updated = 0;
  db.exec("BEGIN");
  try {
    for (const row of rows) {
      const data = JSON.parse(row.data);
      const original = data[verificationField] || "";
      const cleaned = normalizeVerificationValue(original);
      if (cleaned === original) continue;
      data[verificationField] = cleaned;
      update.run(JSON.stringify(data), row.id);
      updated += 1;
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return updated;
}

export async function normalizeDepartmentValues(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const changedBy = normalizeChangedBy(options.changedBy || "system-department-normalization");
  const requestedBatchSize = Number(options.batchSize);

  if (databaseProvider === "postgres") {
    const rows = (
      await getPool().query(
        "SELECT id, full_name, badge_no, department, phone_number, data, updated_at, deleted_at FROM people"
      )
    ).rows;
    const updates = rows
      .map((row) => rowToPerson(row))
      .map((person) => {
        const data = normalizedDepartmentData(person.data || {});
        const change = diffData(person.data, data);
        const summary = summarize(data);
        return departmentRecordNeedsUpdate(person, summary, change)
          ? { person, data, change, summary }
          : null;
      })
      .filter(Boolean);
    const selectedUpdates = departmentNormalizationBatch(updates, requestedBatchSize);

    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      for (const update of selectedUpdates) {
        await client.query(
          `
            UPDATE people
            SET full_name = $1,
                badge_no = $2,
                department = $3,
                phone_number = $4,
                data = $5,
                updated_at = NOW()
            WHERE id = $6
          `,
          [
            update.summary.fullName,
            update.summary.badgeNo,
            update.summary.department,
            update.summary.phoneNumber,
            update.data,
            update.person.id,
          ]
        );
        if (Object.keys(update.change).length) {
          await client.query(
            `
              INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
              VALUES ($1, $2, $3, $4, 'update', $5)
            `,
            [
              update.person.id,
              update.summary.fullName,
              update.summary.badgeNo,
              changedBy,
              update.change,
            ]
          );
        }
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    return departmentNormalizationResult(updates.length, selectedUpdates.length, options.returnSummary);
  }

  const db = getSqlite();
  const rows = db
    .prepare("SELECT id, full_name, badge_no, department, phone_number, data, updated_at, deleted_at FROM people")
    .all();
  const updates = rows
    .map((row) => rowToPerson(row))
    .map((person) => {
      const data = normalizedDepartmentData(person.data || {});
      const change = diffData(person.data, data);
      const summary = summarize(data);
      return departmentRecordNeedsUpdate(person, summary, change)
        ? { person, data, change, summary }
        : null;
    })
    .filter(Boolean);
  const selectedUpdates = departmentNormalizationBatch(updates, requestedBatchSize);
  const updatePersonRecord = db.prepare(`
    UPDATE people
    SET full_name = ?,
        badge_no = ?,
        department = ?,
        phone_number = ?,
        data = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
    VALUES (?, ?, ?, ?, 'update', ?)
  `);

  db.exec("BEGIN");
  try {
    for (const update of selectedUpdates) {
      updatePersonRecord.run(
        update.summary.fullName,
        update.summary.badgeNo,
        update.summary.department,
        update.summary.phoneNumber,
        JSON.stringify(update.data),
        update.person.id
      );
      if (Object.keys(update.change).length) {
        insertAudit.run(
          update.person.id,
          update.summary.fullName,
          update.summary.badgeNo,
          changedBy,
          JSON.stringify(update.change)
        );
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return departmentNormalizationResult(updates.length, selectedUpdates.length, options.returnSummary);
}

export async function renumberSerialNumbers(options = {}) {
  await initializeDatabase({ seedIfEmpty: false });
  const batchSize = Math.max(1, Math.min(Number(options.batchSize) || 250, 1000));
  const changedBy = normalizeChangedBy(options.changedBy || "system-sno-renumbering");
  const people = (await getAllPersonRows()).map(rowToPerson);
  const assignments = buildSerialAssignments(people);
  const updates = assignments
    .filter((assignment) => assignment.oldSerial !== assignment.newSerial)
    .map((assignment) => {
      const data = cleanData({
        ...assignment.person.data,
        [serialField]: assignment.newSerial,
      });
      return {
        person: assignment.person,
        data,
        summary: summarize(data),
        change: {
          [serialField]: {
            old: assignment.oldSerial,
            new: assignment.newSerial,
          },
        },
      };
    });

  const result = {
    total: people.length,
    updated: updates.length,
    batchSize,
    groups: serialGroupSummary(assignments),
    skipped: people
      .filter((person) => !badgeSerialGroup(person.data?.[badgeField] || person.badgeNo))
      .map((person) => serialPreview(person, person.data?.[serialField] || "")),
    first: assignments[0] ? serialPreview(assignments[0].person, assignments[0].newSerial) : null,
    last: assignments.length
      ? serialPreview(assignments[assignments.length - 1].person, assignments[assignments.length - 1].newSerial)
      : null,
  };

  if (options.dryRun || updates.length === 0) {
    return result;
  }

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      for (let start = 0; start < updates.length; start += batchSize) {
        await applyPersonUpdateBatchPostgres(
          client,
          updates.slice(start, start + batchSize),
          changedBy
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    const updatePersonRecord = db.prepare(`
      UPDATE people
      SET full_name = ?,
          badge_no = ?,
          department = ?,
          phone_number = ?,
          data = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND deleted_at IS NULL
    `);
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
      VALUES (?, ?, ?, ?, 'update', ?)
    `);

    db.exec("BEGIN");
    try {
      for (const update of updates) {
        updatePersonRecord.run(
          update.summary.fullName,
          update.summary.badgeNo,
          update.summary.department,
          update.summary.phoneNumber,
          JSON.stringify(update.data),
          update.person.id
        );
        insertAudit.run(
          update.person.id,
          update.summary.fullName,
          update.summary.badgeNo,
          changedBy,
          JSON.stringify(update.change)
        );
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return result;
}

export async function listPeople({ query = "", field = "All fields", limit = 200 } = {}) {
  await initializeDatabase();
  const rows = await getAllPersonRows();

  const normalizedQuery = normalizeSearch(query);
  const normalizedField = searchableFields.includes(field) ? field : "All fields";
  const max = Math.max(1, Math.min(Number(limit) || 200, 500));
  const matched = rows
    .map(rowToPerson)
    .filter((person) => matchesQuery(person, normalizedQuery, normalizedField));

  return {
    total: matched.length,
    results: matched.slice(0, max).map(toSummary),
  };
}

export async function listAllPeople() {
  await initializeDatabase();
  return (await getAllPersonRows()).map(rowToPerson);
}

export async function listElderlyAlerts() {
  await initializeDatabase();
  const asOfIso = datePartsToIso(elderlyAlertScanAsOfParts());

  const rows = databaseProvider === "postgres"
    ? (
        await getPool().query(`
          SELECT
            ea.id AS alert_id,
            ea.person_id,
            ea.name AS alert_name,
            ea.badge_no AS alert_badge_no,
            ea.birth_date AS alert_birth_date,
            ea.turns_70_on,
            ea.status_at_detection,
            ea.detected_at,
            ea.resolved_at,
            p.id,
            p.full_name,
            p.badge_no,
            p.department,
            p.phone_number,
            p.data,
            p.updated_at,
            p.deleted_at
          FROM elderly_alerts AS ea
          INNER JOIN people AS p ON p.id = ea.person_id
          WHERE ea.resolved_at IS NULL
            AND p.deleted_at IS NULL
            AND ea.turns_70_on <= $1::date
          ORDER BY ea.turns_70_on ASC, lower(p.full_name), ea.id
        `, [asOfIso])
      ).rows
    : getSqlite()
        .prepare(`
          SELECT
            ea.id AS alert_id,
            ea.person_id,
            ea.name AS alert_name,
            ea.badge_no AS alert_badge_no,
            ea.birth_date AS alert_birth_date,
            ea.turns_70_on,
            ea.status_at_detection,
            ea.detected_at,
            ea.resolved_at,
            p.id,
            p.full_name,
            p.badge_no,
            p.department,
            p.phone_number,
            p.data,
            p.updated_at,
            p.deleted_at
          FROM elderly_alerts AS ea
          INNER JOIN people AS p ON p.id = ea.person_id
          WHERE ea.resolved_at IS NULL
            AND p.deleted_at IS NULL
            AND ea.turns_70_on <= ?
          ORDER BY ea.turns_70_on ASC, p.full_name COLLATE NOCASE, ea.id
        `)
        .all(asOfIso);

  const results = rows
    .map(rowToElderlyAlert)
    .filter((alert) => alert && !isElderlyAlertResolvedStatus(alert.status));

  return {
    total: results.length,
    results,
  };
}

export async function runElderlyAlertScan(options = {}) {
  await initializeDatabase();
  return runElderlyAlertScanInternal(options);
}

export function getLocationOptions({ state = "", district = "" } = {}) {
  const states = locationOptions.states || [];
  const selectedState = findOption(state, states);
  const districts = selectedState
    ? locationOptions.districtsByState?.[selectedState] || []
    : allLocationDistricts();
  const selectedDistrict = findOption(district, districts);

  let cities = [];
  if (selectedState && selectedDistrict) {
    cities = locationOptions.citiesByStateDistrict?.[selectedState]?.[selectedDistrict] || [];
  } else if (selectedDistrict) {
    cities = allLocationCitiesForDistrict(selectedDistrict);
  }

  return {
    states,
    districts,
    cities,
    selectedState,
    selectedDistrict,
  };
}

export function isSbmExportExcludedPerson(person, asOf = new Date()) {
  const data = person.data || {};
  if (normalizeStatusValue(data[statusField]) === "ELDERLY") return true;

  const birthParts = parseDateParts(data[birthDateField]);
  if (!birthParts) return false;

  return ageOnDate(birthParts, datePartsFromDate(asOf)) >= 70;
}

export async function getVerificationSummary({ department = "" } = {}) {
  await initializeDatabase();
  const people = (await getAllPersonRows()).map(rowToPerson);
  const departments = getDepartmentOptions(people);
  const normalizedDepartment = normalizeSearch(department);
  const filtered = normalizedDepartment
    ? people.filter((person) => normalizeSearch(person.department) === normalizedDepartment)
    : people;
  const counts = countStatuses(filtered);

  return {
    department: department || "",
    departments,
    total: filtered.length,
    counts,
    notAttendedGroups: notAttendedSummaryGroups(counts),
    byDepartment: departments.map((entry) => {
      const departmentPeople = people.filter((person) => person.department === entry.department);
      return {
        department: entry.department,
        label: entry.label,
        total: departmentPeople.length,
        counts: countStatuses(departmentPeople),
      };
    }),
  };
}

export async function listVerificationPeople({ status = "", badgePrefix = "", department = "" } = {}) {
  await initializeDatabase();
  const statusDefinition = verificationStatusListDefinition(status);
  const badgeGroup = notAttendedBadgeGroups.find((group) => group.key === normalizeValue(badgePrefix).toUpperCase());
  const normalizedDepartment = normalizeSearch(department);

  if (!statusDefinition) throw statusError(400, "Unknown verification status list.");
  if (!badgeGroup) throw statusError(400, "Unknown badge prefix group.");

  const results = (await getAllPersonRows())
    .map(rowToPerson)
    .filter((person) => !normalizedDepartment || normalizeSearch(person.department) === normalizedDepartment)
    .filter((person) => verificationStatusKey(person) === statusDefinition.key)
    .filter((person) => badgePrefixForPerson(person) === badgeGroup.key)
    .map(toVerificationListSummary)
    .sort(compareVerificationPeople);

  return {
    status: statusDefinition,
    badgeGroup,
    department: department || "",
    departmentLabel: department || "All departments",
    total: results.length,
    results,
  };
}

export async function getDataQualitySummary(options = {}) {
  await initializeDatabase();
  const onlyNonElderly = Boolean(options.onlyNonElderly);
  const people = (await getAllPersonRows()).map(rowToPerson).filter(isDataQualityBadgePerson);
  const fieldsSummary = dataQualityFields.map(emptyDataQualityFieldSummary);
  const fieldsByKey = new Map(fieldsSummary.map((field) => [field.key, field]));
  const optionSets = dataQualityOptionSets();
  const context = {
    photoPersonIds: await personImagePersonIds(),
  };

  for (const person of people) {
    const group = dataQualityGroupForPerson(person);
    if (!group) continue;

    for (const definition of dataQualityFields) {
      if (onlyNonElderly && definition.key === "majorCentre" && isElderlyStatusPerson(person)) {
        continue;
      }

      const details = dataQualityDetailsForField(
        person,
        definition,
        optionSets.get(definition.key) || new Set(),
        context
      );
      if (!details.issueType) continue;

      const fieldSummary = fieldsByKey.get(definition.key);
      fieldSummary.groups[group.key][details.issueType] += 1;
      fieldSummary.totals[details.issueType] += 1;
    }
  }

  return {
    totalPeople: people.length,
    filters: {
      majorCentreOnlyNonElderly: onlyNonElderly,
    },
    groups: dataQualityGroups.map(({ key, label }) => ({ key, label })),
    issueTypes: dataQualityIssueTypes,
    fields: fieldsSummary,
  };
}

export async function listDataQualityPeople({ field, issue, group, onlyNonElderly = false } = {}) {
  await initializeDatabase();
  const fieldDefinition = dataQualityFields.find((definition) => definition.key === field);
  const issueType = dataQualityIssueTypes.find((definition) => definition.key === issue);
  const groupDefinition = dataQualityGroups.find((definition) => definition.key === group);
  const applyNonElderlyFilter = Boolean(onlyNonElderly) && fieldDefinition?.key === "majorCentre";

  if (!fieldDefinition) throw statusError(400, "Unknown data quality field.");
  if (!issueType) throw statusError(400, "Unknown data quality issue.");
  if (!groupDefinition) throw statusError(400, "Unknown verification group.");

  const people = (await getAllPersonRows())
    .map(rowToPerson)
    .filter(isDataQualityBadgePerson);
  const validOptions = dataQualityOptionSets().get(fieldDefinition.key) || new Set();
  const context = {
    photoPersonIds: fieldDefinition.key === "photo" ? await personImagePersonIds() : new Set(),
  };
  const results = [];

  for (const person of people) {
    if (applyNonElderlyFilter && isElderlyStatusPerson(person)) continue;

    const personGroup = dataQualityGroupForPerson(person);
    if (personGroup?.key !== groupDefinition.key) continue;

    const details = dataQualityDetailsForField(person, fieldDefinition, validOptions, context);
    if (details.issueType !== issueType.key) continue;

    results.push({
      ...toSummary(person),
      verificationStatus: normalizeVerificationValue(person.data?.[verificationField]),
      issueDetails: details.rows,
    });
  }

  results.sort(compareDataQualityPeople);

  return {
    field: { key: fieldDefinition.key, label: fieldDefinition.label },
    issue: dataQualityIssuePayload(fieldDefinition, issueType),
    group: { key: groupDefinition.key, label: groupDefinition.label },
    filters: {
      onlyNonElderly: applyNonElderlyFilter,
    },
    total: results.length,
    results,
  };
}

export async function listAuditLogs({ limit = 500 } = {}) {
  await initializeDatabase();
  const max = Math.max(1, Math.min(Number(limit) || 500, 1000));
  const rows =
    databaseProvider === "postgres"
      ? (
          await getPool().query(
            auditLogSelectSql("", "LIMIT $1"),
            [max]
          )
        ).rows
      : getSqlite()
          .prepare(auditLogSelectSql("", "LIMIT ?"))
          .all(max);

  return rows.map(rowToAuditLog);
}

export async function listAllAuditLogs() {
  await initializeDatabase();
  const rows =
    databaseProvider === "postgres"
      ? (await getPool().query(auditLogSelectSql())).rows
      : getSqlite()
          .prepare(auditLogSelectSql())
          .all();

  return rows.map(rowToAuditLog);
}

export async function createPerson(incomingData, options = {}) {
  await initializeDatabase();
  const changedBy = normalizeChangedBy(options.changedBy);

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    let createdId;
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [591447517]);
      const incoming = cleanData(incomingData || {});
      await assertBadgeNumberAvailablePostgres(client, incoming[badgeField]);
      const serialNo = await nextSerialNumberPostgres(client, incoming[badgeField]);
      const data = cleanData({ ...incoming, [serialField]: serialNo });
      const summary = summarize(data);
      const change = diffData(emptyData(), data);
      const { rows } = await client.query(
        `
          INSERT INTO people (
            full_name,
            badge_no,
            department,
            phone_number,
            data
          )
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id
        `,
        [
          summary.fullName,
          summary.badgeNo,
          summary.department,
          summary.phoneNumber,
          data,
        ]
      );
      createdId = rows[0].id;
      await client.query(
        `
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES ($1, $2, $3, $4, 'create', $5)
        `,
        [createdId, summary.fullName, summary.badgeNo, changedBy, change]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    return getPerson(createdId);
  }

  const db = getSqlite();
  let createdId;
  db.exec("BEGIN IMMEDIATE");
  try {
    const incoming = cleanData(incomingData || {});
    assertBadgeNumberAvailableSqlite(db, incoming[badgeField]);
    const serialNo = nextSerialNumberSqlite(db, incoming[badgeField]);
    const data = cleanData({ ...incoming, [serialField]: serialNo });
    const summary = summarize(data);
    const change = diffData(emptyData(), data);
    const result = db
      .prepare(`
        INSERT INTO people (
          full_name,
          badge_no,
          department,
          phone_number,
          data
        ) VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        summary.fullName,
        summary.badgeNo,
        summary.department,
        summary.phoneNumber,
        JSON.stringify(data)
      );
    createdId = Number(result.lastInsertRowid);
    db
      .prepare(`
        INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
        VALUES (?, ?, ?, ?, 'create', ?)
      `)
      .run(createdId, summary.fullName, summary.badgeNo, changedBy, JSON.stringify(change));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return getPerson(createdId);
}

export async function getPerson(id) {
  await initializeDatabase();
  const row = await getPersonRow(id);
  return row ? rowToPerson(row) : null;
}

export async function getPersonImageMetadata(personId) {
  await initializeDatabase();

  const row = databaseProvider === "postgres"
    ? (
        await getPool().query(
          `
            SELECT
              id,
              person_id,
              badge_no,
              object_key,
              content_type,
              size_bytes,
              etag,
              uploaded_by,
              created_at,
              updated_at
            FROM person_images
            WHERE person_id = $1
          `,
          [Number(personId)]
        )
      ).rows[0]
    : getSqlite()
        .prepare(`
          SELECT
            id,
            person_id,
            badge_no,
            object_key,
            content_type,
            size_bytes,
            etag,
            uploaded_by,
            created_at,
            updated_at
          FROM person_images
          WHERE person_id = ?
        `)
        .get(Number(personId));

  return row ? rowToPersonImageMetadata(row) : null;
}

export async function savePersonImageMetadata(person, image, options = {}) {
  await initializeDatabase();

  if (!person?.id) throw statusError(400, "Person is required before a photo can be saved.");
  const changedBy = normalizeChangedBy(options.changedBy);
  const badgeNo = normalizeValue(image.badgeNo || person.data?.[badgeField] || person.badgeNo);
  const oldMetadata = await getPersonImageMetadata(person.id);
  const oldFileName = oldMetadata?.objectKey ? imageFileNameFromObjectKey(oldMetadata.objectKey) : "";
  const newFileName = imageFileNameFromObjectKey(image.objectKey);
  const change = {
    "User Photo": {
      old: oldFileName,
      new: newFileName,
    },
  };

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `
          INSERT INTO person_images (
            person_id,
            badge_no,
            object_key,
            content_type,
            size_bytes,
            etag,
            uploaded_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (person_id) DO UPDATE
          SET badge_no = EXCLUDED.badge_no,
              object_key = EXCLUDED.object_key,
              content_type = EXCLUDED.content_type,
              size_bytes = EXCLUDED.size_bytes,
              etag = EXCLUDED.etag,
              uploaded_by = EXCLUDED.uploaded_by,
              updated_at = NOW()
        `,
        [
          Number(person.id),
          badgeNo,
          image.objectKey,
          image.contentType,
          Number(image.sizeBytes || 0),
          image.etag || "",
          changedBy,
        ]
      );
      await client.query(
        `
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES ($1, $2, $3, $4, 'update', $5)
        `,
        [Number(person.id), person.fullName || "", badgeNo, changedBy, change]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      db
        .prepare(`
          INSERT INTO person_images (
            person_id,
            badge_no,
            object_key,
            content_type,
            size_bytes,
            etag,
            uploaded_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(person_id) DO UPDATE
          SET badge_no = excluded.badge_no,
              object_key = excluded.object_key,
              content_type = excluded.content_type,
              size_bytes = excluded.size_bytes,
              etag = excluded.etag,
              uploaded_by = excluded.uploaded_by,
              updated_at = CURRENT_TIMESTAMP
        `)
        .run(
          Number(person.id),
          badgeNo,
          image.objectKey,
          image.contentType,
          Number(image.sizeBytes || 0),
          image.etag || "",
          changedBy
        );
      db
        .prepare(`
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES (?, ?, ?, ?, 'update', ?)
        `)
        .run(Number(person.id), person.fullName || "", badgeNo, changedBy, JSON.stringify(change));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return getPersonImageMetadata(person.id);
}

async function getPersonRow(id, { includeDeleted = false } = {}) {
  const deletedFilter = includeDeleted ? "" : " AND deleted_at IS NULL";
  return databaseProvider === "postgres"
    ? (
        await getPool().query(
          `
            SELECT id, full_name, badge_no, department, phone_number, data, updated_at, deleted_at
            FROM people
            WHERE id = $1${deletedFilter}
          `,
          [Number(id)]
        )
      ).rows[0]
    : getSqlite()
        .prepare(`
          SELECT id, full_name, badge_no, department, phone_number, data, updated_at, deleted_at
          FROM people
          WHERE id = ?${deletedFilter}
        `)
        .get(Number(id));
}

async function getAuditLog(id) {
  const rows =
    databaseProvider === "postgres"
      ? (
          await getPool().query(
            auditLogSelectSql("WHERE a.id = $1"),
            [Number(id)]
          )
        ).rows
      : getSqlite()
          .prepare(auditLogSelectSql("WHERE a.id = ?"))
          .all(Number(id));

  return rows[0] ? rowToAuditLog(rows[0]) : null;
}

async function getAllPersonRows() {
  if (databaseProvider === "postgres") {
    return (await getPool().query("SELECT id, full_name, badge_no, department, phone_number, data FROM people WHERE deleted_at IS NULL ORDER BY lower(full_name), full_name")).rows;
  }

  return getSqlite()
    .prepare("SELECT id, full_name, badge_no, department, phone_number, data FROM people WHERE deleted_at IS NULL ORDER BY full_name COLLATE NOCASE")
    .all();
}

async function runElderlyAlertScanInternal(options = {}) {
  const asOfParts = elderlyAlertScanAsOfParts(options.asOf);
  const asOfIso = datePartsToIso(asOfParts);
  const source = normalizeValue(options.source || options.changedBy || "manual") || "manual";
  const runKey = normalizeValue(options.runKey);
  if (runKey) {
    const completedRun = await getExistingElderlyAlertRunSummary(runKey);
    if (completedRun) return completedRun;
  }
  const people = (await getAllPersonRows()).map(rowToPerson);
  const pendingBefore = await pendingElderlyAlertPersonIds();
  const scanPlan = buildElderlyAlertScanPlan(people, asOfParts, pendingBefore);

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const claimedRunId = runKey
        ? await claimElderlyAlertRunPostgres(client, runKey, source)
        : null;
      if (runKey && !claimedRunId) {
        await client.query("ROLLBACK");
        return getExistingElderlyAlertRunSummary(runKey);
      }

      const changed = await upsertElderlyAlertsPostgres(client, scanPlan.alerts);

      const pendingTotal = await pendingElderlyAlertCountPostgres(client, asOfIso);
      const summary = elderlyAlertScanSummary({
        runKey,
        source,
        asOfIso,
        people,
        scanPlan,
        changed,
        pendingTotal,
      });

      if (claimedRunId) {
        await client.query(
          "UPDATE elderly_alert_runs SET summary = $1 WHERE id = $2",
          [summary, claimedRunId]
        );
      }
      await client.query("COMMIT");
      return summary;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  const db = getSqlite();
  db.exec("BEGIN");
  try {
    const claimedRunId = runKey
      ? claimElderlyAlertRunSqlite(db, runKey, source)
      : null;
    if (runKey && !claimedRunId) {
      db.exec("COMMIT");
      return getExistingElderlyAlertRunSummary(runKey);
    }

    const upsertAlert = db.prepare(`
      INSERT INTO elderly_alerts (
        person_id,
        name,
        badge_no,
        birth_date,
        turns_70_on,
        status_at_detection
      )
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(person_id) DO UPDATE
      SET name = excluded.name,
          badge_no = excluded.badge_no,
          birth_date = excluded.birth_date,
          turns_70_on = excluded.turns_70_on,
          status_at_detection = excluded.status_at_detection,
          resolved_at = NULL
      WHERE elderly_alerts.resolved_at IS NOT NULL
    `);

    let changed = 0;
    for (const alert of scanPlan.alerts) {
      const result = upsertAlert.run(
        alert.personId,
        alert.name,
        alert.badgeNo,
        alert.birthDate,
        alert.turns70On,
        alert.status
      );
      changed += result.changes;
    }

    const pendingTotal = pendingElderlyAlertCountSqlite(db, asOfIso);
    const summary = elderlyAlertScanSummary({
      runKey,
      source,
      asOfIso,
      people,
      scanPlan,
      changed,
      pendingTotal,
    });

    if (claimedRunId) {
      db
        .prepare("UPDATE elderly_alert_runs SET summary = ? WHERE id = ?")
        .run(JSON.stringify(summary), claimedRunId);
    }
    db.exec("COMMIT");
    return summary;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function buildElderlyAlertScanPlan(people, asOfParts, pendingBefore) {
  const plan = {
    alerts: [],
    alreadyPending: 0,
    skippedNoBirthDate: 0,
    skippedElderly: 0,
    skippedNotYet70: 0,
  };
  const asOfIso = datePartsToIso(asOfParts);

  for (const person of people) {
    const data = person.data || {};
    const status = normalizeStatusValue(data[statusField]);
    if (isElderlyAlertResolvedStatus(status)) {
      plan.skippedElderly += 1;
      continue;
    }

    const birthParts = parseDateParts(data[birthDateField]);
    if (!birthParts) {
      plan.skippedNoBirthDate += 1;
      continue;
    }

    const turns70 = addYearsToDateParts(birthParts, 70);
    const turns70Iso = datePartsToIso(turns70);
    if (turns70Iso > asOfIso) {
      plan.skippedNotYet70 += 1;
      continue;
    }

    if (pendingBefore.has(Number(person.id))) {
      plan.alreadyPending += 1;
    }

    plan.alerts.push({
      personId: Number(person.id),
      name: person.fullName || "",
      badgeNo: normalizeValue(data[badgeField] || person.badgeNo),
      birthDate: normalizeDateValue(data[birthDateField]),
      turns70On: turns70Iso,
      status,
    });
  }

  return plan;
}

async function pendingElderlyAlertPersonIds() {
  if (databaseProvider === "postgres") {
    const { rows } = await getPool().query("SELECT person_id FROM elderly_alerts WHERE resolved_at IS NULL");
    return new Set(rows.map((row) => Number(row.person_id)));
  }

  return new Set(
    getSqlite()
      .prepare("SELECT person_id FROM elderly_alerts WHERE resolved_at IS NULL")
      .all()
      .map((row) => Number(row.person_id))
  );
}

async function personImagePersonIds() {
  if (databaseProvider === "postgres") {
    const { rows } = await getPool().query("SELECT person_id FROM person_images");
    return new Set(rows.map((row) => Number(row.person_id)));
  }

  return new Set(
    getSqlite()
      .prepare("SELECT person_id FROM person_images")
      .all()
      .map((row) => Number(row.person_id))
  );
}

async function upsertElderlyAlertsPostgres(client, alerts) {
  const batchSize = 500;
  let changed = 0;

  for (let start = 0; start < alerts.length; start += batchSize) {
    const batch = alerts.slice(start, start + batchSize);
    const values = [];
    const placeholders = batch.map((alert, index) => {
      const offset = index * 6;
      values.push(
        alert.personId,
        alert.name,
        alert.badgeNo,
        alert.birthDate,
        alert.turns70On,
        alert.status
      );
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`;
    });

    const result = await client.query(
      `
        INSERT INTO elderly_alerts (
          person_id,
          name,
          badge_no,
          birth_date,
          turns_70_on,
          status_at_detection
        )
        VALUES ${placeholders.join(", ")}
        ON CONFLICT (person_id) DO UPDATE
        SET name = EXCLUDED.name,
            badge_no = EXCLUDED.badge_no,
            birth_date = EXCLUDED.birth_date,
            turns_70_on = EXCLUDED.turns_70_on,
            status_at_detection = EXCLUDED.status_at_detection,
            resolved_at = NULL
        WHERE elderly_alerts.resolved_at IS NOT NULL
      `,
      values
    );
    changed += result.rowCount;
  }

  return changed;
}

async function claimElderlyAlertRunPostgres(client, runKey, source) {
  const { rows } = await client.query(
    `
      INSERT INTO elderly_alert_runs (run_key, source, summary)
      VALUES ($1, $2, $3)
      ON CONFLICT (run_key) DO NOTHING
      RETURNING id
    `,
    [runKey, source, {}]
  );
  return rows[0]?.id || null;
}

function claimElderlyAlertRunSqlite(db, runKey, source) {
  const result = db
    .prepare("INSERT OR IGNORE INTO elderly_alert_runs (run_key, source, summary) VALUES (?, ?, ?)")
    .run(runKey, source, "{}");
  if (!result.changes) return null;
  return Number(result.lastInsertRowid);
}

async function getExistingElderlyAlertRunSummary(runKey) {
  const row = databaseProvider === "postgres"
    ? (
        await getPool().query(
          "SELECT run_key, source, summary, created_at FROM elderly_alert_runs WHERE run_key = $1",
          [runKey]
        )
      ).rows[0]
    : getSqlite()
        .prepare("SELECT run_key, source, summary, created_at FROM elderly_alert_runs WHERE run_key = ?")
        .get(runKey);

  if (!row) return null;
  const summary = typeof row.summary === "string" ? JSON.parse(row.summary) : row.summary;

  return {
    ...summary,
    runKey,
    source: row.source,
    skipped: true,
    message: "This scan has already run.",
    createdAt: row.created_at,
  };
}

async function pendingElderlyAlertCountPostgres(client, asOfIso) {
  const { rows } = await client.query(`
    SELECT COUNT(*)::int AS total
    FROM elderly_alerts AS ea
    INNER JOIN people AS p ON p.id = ea.person_id
    WHERE ea.resolved_at IS NULL
      AND p.deleted_at IS NULL
      AND ea.turns_70_on <= $3::date
      AND NOT (upper(coalesce(p.data->>$1, '')) = ANY($2::text[]))
  `, [statusField, [...elderlyAlertResolvedStatuses], asOfIso]);
  return rows[0]?.total || 0;
}

function pendingElderlyAlertCountSqlite(db, asOfIso) {
  const rows = db
    .prepare(`
      SELECT p.data
      FROM elderly_alerts AS ea
      INNER JOIN people AS p ON p.id = ea.person_id
      WHERE ea.resolved_at IS NULL
        AND p.deleted_at IS NULL
        AND ea.turns_70_on <= ?
    `)
    .all(asOfIso);
  return rows.filter((row) => !isElderlyAlertResolvedStatus(JSON.parse(row.data)?.[statusField])).length;
}

function elderlyAlertScanSummary({
  runKey,
  source,
  asOfIso,
  people,
  scanPlan,
  changed,
  pendingTotal,
}) {
  return {
    ok: true,
    runKey: runKey || "",
    source,
    asOf: asOfIso,
    checked: people.length,
    eligible: scanPlan.alerts.length,
    createdOrReopened: changed,
    alreadyPending: scanPlan.alreadyPending,
    skippedElderly: scanPlan.skippedElderly,
    skippedNoBirthDate: scanPlan.skippedNoBirthDate,
    skippedNotYet70: scanPlan.skippedNotYet70,
    pendingTotal,
  };
}

async function resolveElderlyAlertForPerson(clientOrDb, personId) {
  if (databaseProvider === "postgres") {
    await clientOrDb.query(
      "UPDATE elderly_alerts SET resolved_at = NOW() WHERE person_id = $1 AND resolved_at IS NULL",
      [Number(personId)]
    );
    return;
  }

  clientOrDb
    .prepare("UPDATE elderly_alerts SET resolved_at = CURRENT_TIMESTAMP WHERE person_id = ? AND resolved_at IS NULL")
    .run(Number(personId));
}

export async function updatePerson(id, incomingData, options = {}) {
  const existing = await getPerson(id);
  if (!existing) return null;

  const data = cleanData({ ...existing.data, ...(incomingData || {}) });
  const summary = summarize(data);
  const change = diffData(existing.data, data);
  const changedBy = normalizeChangedBy(options.changedBy);

  if (Object.keys(change).length === 0) {
    return existing;
  }

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `
          UPDATE people
          SET full_name = $1,
              badge_no = $2,
              department = $3,
              phone_number = $4,
              data = $5,
              updated_at = NOW()
          WHERE id = $6
        `,
        [
          summary.fullName,
          summary.badgeNo,
          summary.department,
          summary.phoneNumber,
          data,
          Number(id),
        ]
      );
      await client.query(
        `
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES ($1, $2, $3, $4, 'update', $5)
        `,
        [Number(id), summary.fullName, summary.badgeNo, changedBy, change]
      );
      if (isElderlyAlertResolvedStatus(data[statusField])) {
        await resolveElderlyAlertForPerson(client, id);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      db
        .prepare(`
        UPDATE people
        SET full_name = ?,
            badge_no = ?,
            department = ?,
            phone_number = ?,
            data = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
        .run(
          summary.fullName,
          summary.badgeNo,
          summary.department,
          summary.phoneNumber,
          JSON.stringify(data),
          Number(id)
        );
      db
        .prepare(`
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES (?, ?, ?, ?, 'update', ?)
        `)
        .run(Number(id), summary.fullName, summary.badgeNo, changedBy, JSON.stringify(change));
      if (isElderlyAlertResolvedStatus(data[statusField])) {
        await resolveElderlyAlertForPerson(db, id);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return getPerson(id);
}

export async function deletePerson(id, options = {}) {
  await initializeDatabase();
  const existing = await getPerson(id);
  if (!existing) return null;

  const changedBy = normalizeChangedBy(options.changedBy);
  const change = diffData(existing.data, emptyData());

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `
          UPDATE people
          SET deleted_at = NOW(),
              updated_at = NOW()
          WHERE id = $1
            AND deleted_at IS NULL
        `,
        [Number(id)]
      );
      await client.query(
        `
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES ($1, $2, $3, $4, 'delete', $5)
        `,
        [Number(id), existing.fullName, existing.badgeNo, changedBy, change]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      db
        .prepare(`
          UPDATE people
          SET deleted_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
            AND deleted_at IS NULL
        `)
        .run(Number(id));
      db
        .prepare(`
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES (?, ?, ?, ?, 'delete', ?)
        `)
        .run(Number(id), existing.fullName, existing.badgeNo, changedBy, JSON.stringify(change));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return existing;
}

export async function restorePersonFromAudit(auditId, options = {}) {
  await initializeDatabase();
  const audit = await getAuditLog(auditId);
  if (!audit) return null;
  if (audit.action !== "delete") {
    throw statusError(400, "Only deleted records can be restored.");
  }
  if (!audit.restorable) {
    throw statusError(409, "This deleted record has already been restored.");
  }

  const existingRow = await getPersonRow(audit.personId, { includeDeleted: true });
  if (!existingRow) {
    throw statusError(409, "The original deleted record is no longer available to restore.");
  }

  const existing = rowToPerson(existingRow);
  const data = dataFromAuditSnapshot(audit.change, existing.data);
  const summary = summarize(data);
  const change = diffData(emptyData(), data);
  const changedBy = normalizeChangedBy(options.changedBy);

  if (databaseProvider === "postgres") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `
          UPDATE people
          SET full_name = $1,
              badge_no = $2,
              department = $3,
              phone_number = $4,
              data = $5,
              deleted_at = NULL,
              updated_at = NOW()
          WHERE id = $6
            AND deleted_at IS NOT NULL
        `,
        [
          summary.fullName,
          summary.badgeNo,
          summary.department,
          summary.phoneNumber,
          data,
          audit.personId,
        ]
      );
      await client.query(
        `
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES ($1, $2, $3, $4, 'restore', $5)
        `,
        [audit.personId, summary.fullName, summary.badgeNo, changedBy, change]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      db
        .prepare(`
          UPDATE people
          SET full_name = ?,
              badge_no = ?,
              department = ?,
              phone_number = ?,
              data = ?,
              deleted_at = NULL,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
            AND deleted_at IS NOT NULL
        `)
        .run(
          summary.fullName,
          summary.badgeNo,
          summary.department,
          summary.phoneNumber,
          JSON.stringify(data),
          audit.personId
        );
      db
        .prepare(`
          INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
          VALUES (?, ?, ?, ?, 'restore', ?)
        `)
        .run(audit.personId, summary.fullName, summary.badgeNo, changedBy, JSON.stringify(change));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return getPerson(audit.personId);
}

function getSqlite() {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = require("node:sqlite");
  fs.mkdirSync(dataDir, { recursive: true });
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec("PRAGMA journal_mode = WAL");
  sqliteDb.exec("PRAGMA foreign_keys = ON");
  return sqliteDb;
}

function getPool() {
  if (pgPool) return pgPool;
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
    max: Number(process.env.DATABASE_POOL_MAX || 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  return pgPool;
}

function migrateSqlite() {
  const db = getSqlite();
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      badge_no TEXT,
      department TEXT,
      phone_number TEXT,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      deleted_at TEXT
    )
  `);
  let columns = db.prepare("PRAGMA table_info(people)").all().map((column) => column.name);
  if (columns.includes("team")) {
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE people_without_team (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          full_name TEXT NOT NULL,
          badge_no TEXT,
          department TEXT,
          phone_number TEXT,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `);
      db.exec(`
        INSERT INTO people_without_team (
          id,
          full_name,
          badge_no,
          department,
          phone_number,
          data,
          created_at,
          updated_at,
          deleted_at
        )
        SELECT
          id,
          full_name,
          badge_no,
          department,
          phone_number,
          data,
          created_at,
          updated_at,
          NULL
        FROM people
      `);
      db.exec("DROP TABLE people");
      db.exec("ALTER TABLE people_without_team RENAME TO people");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  columns = db.prepare("PRAGMA table_info(people)").all().map((column) => column.name);
  if (!columns.includes("deleted_at")) {
    db.exec("ALTER TABLE people ADD COLUMN deleted_at TEXT");
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_people_name ON people(full_name)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_people_badge ON people(badge_no)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_people_phone ON people(phone_number)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_people_deleted_at ON people(deleted_at)");
  backfillMissingDataFieldsSqlite(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      badge_no TEXT,
      changed_by TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL DEFAULT 'update',
      "change" TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const auditColumns = db.prepare("PRAGMA table_info(audit_logs)").all().map((column) => column.name);
  if (!auditColumns.includes("changed_by")) {
    db.exec("ALTER TABLE audit_logs ADD COLUMN changed_by TEXT NOT NULL DEFAULT 'system'");
  }
  if (!auditColumns.includes("action")) {
    db.exec("ALTER TABLE audit_logs ADD COLUMN action TEXT NOT NULL DEFAULT 'update'");
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_audit_logs_person_id ON audit_logs(person_id)");
  db.exec(`
    CREATE TABLE IF NOT EXISTS person_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id INTEGER NOT NULL UNIQUE REFERENCES people(id) ON DELETE CASCADE,
      badge_no TEXT NOT NULL,
      object_key TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      etag TEXT,
      uploaded_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.exec("CREATE INDEX IF NOT EXISTS idx_person_images_badge_no ON person_images(badge_no)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_person_images_object_key ON person_images(object_key)");
  db.exec(`
    CREATE TABLE IF NOT EXISTS elderly_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id INTEGER NOT NULL UNIQUE REFERENCES people(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      badge_no TEXT,
      birth_date TEXT NOT NULL,
      turns_70_on TEXT NOT NULL,
      status_at_detection TEXT,
      detected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resolved_at TEXT
    )
  `);
  db.exec("CREATE INDEX IF NOT EXISTS idx_elderly_alerts_resolved_at ON elderly_alerts(resolved_at)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_elderly_alerts_turns_70_on ON elderly_alerts(turns_70_on)");
  db.exec(`
    CREATE TABLE IF NOT EXISTS elderly_alert_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_key TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.exec("CREATE INDEX IF NOT EXISTS idx_elderly_alert_runs_created_at ON elderly_alert_runs(created_at)");
}

async function migratePostgres() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS people (
      id BIGSERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      badge_no TEXT,
      department TEXT,
      phone_number TEXT,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    )
  `);
  await pool.query("ALTER TABLE people DROP COLUMN IF EXISTS team");
  await pool.query("ALTER TABLE people ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_people_name ON people (lower(full_name))");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_people_badge ON people (lower(badge_no))");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_people_phone ON people (phone_number)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_people_data ON people USING GIN (data)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_people_deleted_at ON people (deleted_at)");
  await backfillMissingDataFieldsPostgres(pool);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id BIGSERIAL PRIMARY KEY,
      person_id BIGINT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      badge_no TEXT,
      changed_by TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL DEFAULT 'update',
      "change" JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query("ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS changed_by TEXT NOT NULL DEFAULT 'system'");
  await pool.query("ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS action TEXT NOT NULL DEFAULT 'update'");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_audit_logs_person_id ON audit_logs (person_id)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS person_images (
      id BIGSERIAL PRIMARY KEY,
      person_id BIGINT NOT NULL UNIQUE REFERENCES people(id) ON DELETE CASCADE,
      badge_no TEXT NOT NULL,
      object_key TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes BIGINT NOT NULL DEFAULT 0,
      etag TEXT,
      uploaded_by TEXT NOT NULL DEFAULT 'system',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_person_images_badge_no ON person_images (lower(badge_no))");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_person_images_object_key ON person_images (object_key)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS elderly_alerts (
      id BIGSERIAL PRIMARY KEY,
      person_id BIGINT NOT NULL UNIQUE REFERENCES people(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      badge_no TEXT,
      birth_date TEXT NOT NULL,
      turns_70_on DATE NOT NULL,
      status_at_detection TEXT,
      detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_elderly_alerts_resolved_at ON elderly_alerts (resolved_at)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_elderly_alerts_turns_70_on ON elderly_alerts (turns_70_on)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS elderly_alert_runs (
      id BIGSERIAL PRIMARY KEY,
      run_key TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL,
      summary JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_elderly_alert_runs_created_at ON elderly_alert_runs (created_at DESC)");
}

function backfillMissingDataFieldsSqlite(db) {
  const template = emptyData();
  const rows = db.prepare("SELECT id, data FROM people").all();
  const updates = [];

  for (const row of rows) {
    let data;
    try {
      data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    } catch {
      continue;
    }
    if (!data || fields.every((field) => Object.hasOwn(data, field))) continue;
    updates.push({
      id: row.id,
      data: JSON.stringify({ ...template, ...data }),
    });
  }

  if (!updates.length) return;

  const update = db.prepare("UPDATE people SET data = ? WHERE id = ?");
  db.exec("BEGIN");
  try {
    for (const row of updates) {
      update.run(row.data, row.id);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function backfillMissingDataFieldsPostgres(pool) {
  await pool.query(
    `
      UPDATE people
      SET data = $1::jsonb || data
      WHERE NOT (data ?& $2::text[])
    `,
    [emptyData(), fields]
  );
}

function seedSqlite() {
  const people = readSeedPeople();
  const insert = getSqlite().prepare(`
    INSERT INTO people (
      full_name,
      badge_no,
      department,
      phone_number,
      data
    ) VALUES (?, ?, ?, ?, ?)
  `);

  getSqlite().exec("BEGIN");
  try {
    for (const person of people) {
      const data = cleanData(person.data || {});
      const summary = summarize(data);
      insert.run(
        summary.fullName || person.fullName || "",
        summary.badgeNo || person.badgeNo || "",
        summary.department || person.department || "",
        summary.phoneNumber || person.phoneNumber || "",
        JSON.stringify(data)
      );
    }
    getSqlite().exec("COMMIT");
  } catch (error) {
    getSqlite().exec("ROLLBACK");
    throw error;
  }
}

async function seedPostgres() {
  const people = readSeedPeople();
  const pool = getPool();
  const client = await pool.connect();
  const batchSize = 200;
  try {
    await client.query("BEGIN");
    for (let start = 0; start < people.length; start += batchSize) {
      const batch = people.slice(start, start + batchSize);
      const values = [];
      const placeholders = batch.map((person, index) => {
        const data = cleanData(person.data || {});
        const summary = summarize(data);
        const offset = index * 5;
        values.push(
          summary.fullName || person.fullName || "",
          summary.badgeNo || person.badgeNo || "",
          summary.department || person.department || "",
          summary.phoneNumber || person.phoneNumber || "",
          data
        );
        return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`;
      });
      await client.query(
        `
          INSERT INTO people (
            full_name,
            badge_no,
            department,
            phone_number,
            data
          ) VALUES ${placeholders.join(", ")}
        `,
        values
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function readSeedPeople() {
  if (!fs.existsSync(seedPath)) {
    throw new Error(`Missing seed file: ${seedPath}`);
  }
  return JSON.parse(fs.readFileSync(seedPath, "utf8"));
}

function cleanData(data) {
  return Object.fromEntries(
    fields.map((field) => [field, normalizeFieldValue(field, data[field])])
  );
}

function normalizedDepartmentData(data) {
  return cleanData({
    ...data,
    ...Object.fromEntries(
      [...departmentFields].map((field) => [field, normalizeDepartmentValue(data?.[field])])
    ),
  });
}

function departmentRecordNeedsUpdate(person, summary, change) {
  return (
    Object.keys(change).length > 0 ||
    normalizeValue(person.fullName) !== normalizeValue(summary.fullName) ||
    normalizeValue(person.badgeNo) !== normalizeValue(summary.badgeNo) ||
    normalizeValue(person.department) !== normalizeValue(summary.department) ||
    normalizeValue(person.phoneNumber) !== normalizeValue(summary.phoneNumber)
  );
}

function departmentNormalizationBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 250));
}

function departmentNormalizationResult(totalPending, updated, returnSummary = false) {
  if (!returnSummary) return updated;
  return {
    updated,
    remaining: Math.max(0, totalPending - updated),
  };
}

function emailCleanupBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 250));
}

function emailCleanupResult(totalPending, updated, returnSummary = false, updates = []) {
  if (!returnSummary) return updated;
  return {
    updated,
    remaining: Math.max(0, totalPending - updated),
    preview: updates.slice(0, 25).map((entry) => ({
      id: Number(entry.id),
      name: entry.name || "",
      badgeNo: entry.badgeNo || "",
      oldEmail: entry.oldEmail || "",
      newEmail: entry.email || "",
    })),
  };
}

function placeholderTextUpdates(people) {
  return people
    .map((person) => {
      const data = { ...(person.data || {}) };
      const changes = [];
      for (const field of placeholderTextFields) {
        const oldValue = normalizeValue(data[field]);
        const newValue = sanitizePlaceholderTextValue(oldValue);
        if (oldValue !== newValue) {
          data[field] = newValue;
          changes.push({ field, oldValue, newValue });
        }
      }
      return changes.length ? { person, data, changes } : null;
    })
    .filter(Boolean);
}

function placeholderTextCleanupBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 250));
}

function placeholderTextCleanupResult(totalPending, updated, returnSummary = false, updates = []) {
  if (!returnSummary) return updated;
  return {
    updated,
    remaining: Math.max(0, totalPending - updated),
    preview: updates.slice(0, 25).map((entry) => ({
      id: Number(entry.person.id),
      name: entry.person.fullName || "",
      badgeNo: entry.person.badgeNo || "",
      changes: entry.changes,
    })),
  };
}

function buildMajorCentreMappingPlan(people) {
  const plan = {
    totalPeople: people.length,
    updates: [],
    alreadySet: [],
    leftBlank: [],
    skipped: [],
  };
  const validMajorCentreOptions = new Set(dropdownOptions[majorCentreField] || []);

  for (const person of people) {
    const originalData = person.data || {};
    const currentMajorCentre = normalizeValue(originalData[majorCentreField]);
    const status = normalizeStatusValue(originalData[statusField]);
    const department = normalizeDepartmentValue(originalData[localCentreField] || person.department);
    const gender = normalizeValue(originalData[genderField]);

    if (status === "ELDERLY") {
      if (currentMajorCentre) {
        addMajorCentreUpdate(plan, person, "", "Status is ELDERLY, so Major Centre must remain blank");
      } else {
        plan.leftBlank.push(majorCentrePlanPreview(person, {
          department,
          gender,
          status,
          reason: "Status is ELDERLY",
        }));
      }
      continue;
    }

    if (currentMajorCentre) {
      plan.alreadySet.push(majorCentrePlanPreview(person, {
        department,
        gender,
        status,
        targetValue: currentMajorCentre,
        reason: "Major Centre already set",
      }));
      continue;
    }

    const targetValue = majorCentreForDepartment(department, gender);
    if (!targetValue) {
      plan.leftBlank.push(majorCentrePlanPreview(person, {
        department,
        gender,
        status,
        reason: majorCentreDepartmentMapsBlank(department)
          ? "Department maps to blank"
          : "No department mapping",
      }));
      continue;
    }

    if (!validMajorCentreOptions.has(targetValue)) {
      plan.skipped.push(majorCentrePlanPreview(person, {
        department,
        gender,
        status,
        targetValue,
        reason: "Target value is not present in Major Centre dropdown options",
      }));
      continue;
    }

    addMajorCentreUpdate(plan, person, targetValue, "Department mapping");
  }

  return plan;
}

function addMajorCentreUpdate(plan, person, targetValue, reason) {
  const originalData = person.data || {};
  const data = cleanData({
    ...originalData,
    [majorCentreField]: targetValue,
  });
  const change = diffData(originalData, data);
  if (!Object.keys(change).length) return;

  const department = normalizeDepartmentValue(originalData[localCentreField] || person.department);
  plan.updates.push({
    person,
    data,
    summary: summarize(data),
    change,
    ...majorCentrePlanPreview(person, {
      department,
      gender: originalData[genderField],
      status: normalizeStatusValue(originalData[statusField]),
      expectedValue: normalizeValue(originalData[majorCentreField]),
      targetValue,
      reason,
    }),
  });
}

function majorCentreMappingBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 250));
}

function majorCentreMappingResult(plan, updated, { returnSummary = false, prOnly = true } = {}) {
  if (!returnSummary) return updated;
  return {
    totalPeople: plan.totalPeople,
    prOnly,
    updated,
    remaining: Math.max(0, plan.updates.length - updated),
    peopleToUpdate: plan.updates.length,
    alreadySet: plan.alreadySet.length,
    leftBlank: plan.leftBlank.length,
    leftBlankReasons: countBy(plan.leftBlank.map((entry) => entry.reason)),
    skipped: plan.skipped.length,
    valueChanges: countBy(
      plan.updates.map((entry) => `${entry.expectedValue || "<blank>"} -> ${entry.targetValue || "<blank>"}`)
    ),
    preview: plan.updates.slice(0, 25).map(majorCentreUpdatePreview),
    leftBlankPreview: plan.leftBlank.slice(0, 25),
    skippedPreview: plan.skipped.slice(0, 25),
  };
}

function personCoreFieldUpdates(people) {
  return people.map((person) => {
    const originalData = person.data || {};
    const data = normalizedPersonCoreData(originalData);
    const change = diffData(originalData, data);
    return {
      person,
      data,
      summary: summarize(data),
      change,
    };
  }).filter((update) => Object.keys(update.change).length > 0);
}

function normalizedPersonCoreData(data) {
  return {
    ...data,
    [genderField]: normalizeGenderValue(data?.[genderField]),
    [fatherNameField]: normalizeFatherNameValue(data?.[fatherNameField]),
  };
}

function personCoreFieldBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 500));
}

function personCoreFieldCleanupResult(updates, updated, returnSummary = false) {
  if (!returnSummary) return updated;
  return {
    peopleToUpdate: updates.length,
    updated,
    remaining: Math.max(0, updates.length - updated),
    fieldChanges: countBy(updates.flatMap((entry) => Object.keys(entry.change))),
    preview: updates.slice(0, 25).map((entry) => ({
      id: entry.person.id,
      badgeNo: entry.summary.badgeNo,
      name: entry.summary.fullName,
      changes: entry.change,
    })),
  };
}

function countBy(values) {
  return values.reduce((counts, value) => {
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

function majorCentreUpdatePreview(entry) {
  return {
    id: entry.id,
    badgeNo: entry.badgeNo,
    name: entry.name,
    department: entry.department,
    gender: entry.gender,
    status: entry.status,
    oldMajorCentre: entry.expectedValue,
    newMajorCentre: entry.targetValue,
    reason: entry.reason,
  };
}

function majorCentrePlanPreview(person, details = {}) {
  return {
    id: Number(person.id),
    badgeNo: person.badgeNo || person.data?.[badgeField] || "",
    name: person.fullName || person.name || "",
    department: normalizeValue(details.department),
    gender: normalizeValue(details.gender),
    status: normalizeValue(details.status),
    expectedValue: normalizeValue(details.expectedValue),
    targetValue: normalizeValue(details.targetValue),
    reason: details.reason || "",
  };
}

function majorCentreForDepartment(department, gender) {
  const key = majorCentreDepartmentKey(department);
  if (!key || blankMajorCentreDepartmentKeys.has(key)) return "";
  if (key === "HORTICULTURE") {
    const normalizedGender = normalizeGenderValue(gender);
    if (normalizedGender === "F") return "SEWA COLLECTION";
    if (normalizedGender === "M") return "SECURITY";
    return "";
  }
  return directMajorCentreDepartmentMappings.get(key) || "";
}

function majorCentreDepartmentMapsBlank(department) {
  const key = majorCentreDepartmentKey(department);
  return Boolean(key && blankMajorCentreDepartmentKeys.has(key));
}

function majorCentreDepartmentKey(value) {
  const normalized = normalizeValue(value).toUpperCase();
  const compact = normalized.replace(/[.\s_-]+/g, "");

  if (["ADMIN", "ADMINISTRATION", "ADMINSTRATION"].includes(compact)) return "ADMINISTRATION";
  if (compact === "AUDIOVISUAL") return "AUDIO-VISUAL";
  if (compact === "BAALPATHI" || compact === "BALPATHI") return "BAAL PATHI";
  if (compact === "BAALSATSANG" || compact === "BALSATSANG") return "BAAL SATSANG";
  if (compact === "BAV") return "BAV";
  if (compact === "FR" || compact === "FOREIGNERSRECEPTION") return "FOREIGNERS RECEPTION";
  if (compact === "HRT" || compact === "HORTICULTURE") return "HORTICULTURE";
  if (compact === "IT") return "I.T.";
  if (compact === "MNT" || compact === "MAINTENANCE") return "MAINTENANCE";
  if (compact === "SEVACOLLECTION" || compact === "SEWACOLLECTION") return "SEWA COLLECTION";
  if (compact === "SEVASAMITI" || compact === "SEWASAMITI") return "SEWA SAMITI";
  if (compact === "ZONALOFFICE") return "ZONAL OFFICE";

  return normalized;
}

function normalizeStatusImportRows(rows) {
  if (!Array.isArray(rows)) {
    throw statusError(400, "Status import rows must be an array.");
  }

  return rows
    .map((row, index) => {
      const badgeNo = normalizeValue(row?.badgeNo || row?.[badgeField]);
      const name = normalizeValue(row?.name || row?.fullName);
      const status = normalizeStatusValue(row?.status || row?.[statusField]);
      return {
        index,
        badgeNo,
        badgeKey: statusImportBadgeKey(badgeNo),
        name,
        nameKey: statusImportNameKey(name),
        status,
      };
    })
    .filter((row) => row.badgeKey && row.status);
}

function dedupeStatusImportRows(rows) {
  const byBadge = new Map();
  const duplicates = [];

  for (const row of rows) {
    const existing = byBadge.get(row.badgeKey);
    if (existing) {
      duplicates.push({ first: existing, duplicate: row });
      continue;
    }
    byBadge.set(row.badgeKey, row);
  }

  return {
    rows: [...byBadge.values()],
    duplicateSourceRows: duplicates,
  };
}

function peopleByBadgeKey(people) {
  const byBadge = new Map();
  for (const person of people) {
    const badgeKey = statusImportBadgeKey(person.data?.[badgeField] || person.badgeNo);
    if (!badgeKey) continue;
    const entries = byBadge.get(badgeKey) || [];
    entries.push(person);
    byBadge.set(badgeKey, entries);
  }
  return byBadge;
}

function buildStatusImportPlan(sourceRows, peopleByBadge) {
  const plan = {
    updates: [],
    alreadyCurrent: [],
    unmatched: [],
    duplicateDbBadges: [],
    nameMismatches: [],
  };

  for (const row of sourceRows) {
    const matches = peopleByBadge.get(row.badgeKey) || [];
    if (matches.length === 0) {
      plan.unmatched.push(row);
      continue;
    }
    if (matches.length > 1) {
      plan.duplicateDbBadges.push({ source: row, matches });
      continue;
    }

    const person = matches[0];
    const personNameKey = statusImportNameKey(person.fullName);
    if (row.nameKey && personNameKey && row.nameKey !== personNameKey) {
      plan.nameMismatches.push({
        source: row,
        person,
      });
      continue;
    }

    const oldStatus = normalizeStatusValue(person.data?.[statusField]);
    if (oldStatus === row.status) {
      plan.alreadyCurrent.push({ source: row, person, oldStatus, newStatus: row.status });
      continue;
    }

    plan.updates.push({
      source: row,
      person,
      oldStatus,
      newStatus: row.status,
    });
  }

  return plan;
}

function statusImportBatch(updates, requestedBatchSize) {
  if (!Number.isFinite(requestedBatchSize) || requestedBatchSize <= 0) return updates;
  return updates.slice(0, Math.min(Math.floor(requestedBatchSize), 250));
}

function statusImportResult(plan, updated, source, returnSummary = false) {
  if (!returnSummary) return updated;
  return {
    updated,
    remaining: Math.max(0, plan.updates.length - updated),
    alreadyCurrent: plan.alreadyCurrent.length,
    unmatched: plan.unmatched.length,
    nameMismatches: plan.nameMismatches.length,
    duplicateSourceRows: source.duplicateSourceRows.length,
    duplicateDbBadges: plan.duplicateDbBadges.length,
    preview: plan.updates.slice(0, 25).map(statusImportUpdatePreview),
    unmatchedPreview: plan.unmatched.slice(0, 25).map(statusImportSourcePreview),
    nameMismatchPreview: plan.nameMismatches.slice(0, 25).map((entry) => ({
      id: entry.person.id,
      badgeNo: entry.source.badgeNo,
      sourceName: entry.source.name,
      dbName: entry.person.fullName || "",
      status: entry.source.status,
    })),
  };
}

function statusImportUpdatePreview(entry) {
  return {
    id: entry.person.id,
    badgeNo: entry.source.badgeNo,
    name: entry.person.fullName || "",
    oldStatus: entry.oldStatus || "",
    newStatus: entry.newStatus,
  };
}

function statusImportSourcePreview(entry) {
  return {
    badgeNo: entry.badgeNo,
    name: entry.name,
    status: entry.status,
  };
}

function statusImportBadgeKey(value) {
  return normalizeValue(value).toUpperCase();
}

function statusImportNameKey(value) {
  return normalizeValue(value).toUpperCase().replace(/[^A-Z0-9]+/g, "");
}

function normalizeAttendanceImportRows(rows) {
  const sourceRows = Array.isArray(rows) ? rows : [];
  return sourceRows.map((row, index) => {
    const rawBadge = normalizeValue(attendanceIncomingValue(row, "badgeNo", "rawBadge"));
    const rawDate = normalizeValue(attendanceIncomingValue(row, "attendanceDate", "rawDate"));
    const badge = normalizeAttendanceBadge(rawBadge);
    const date = normalizeAttendanceDate(rawDate);
    const issues = [
      badge.valid ? "" : badge.message,
      date.valid ? "" : date.message,
      row?.fileIssue ? "Workbook row could not be read." : "",
    ].filter(Boolean);

    return {
      index,
      clientRowId: normalizeValue(row?.clientRowId) || String(index + 1),
      fileName: normalizeValue(row?.fileName),
      sheetName: normalizeValue(row?.sheetName),
      rowNumber: normalizeValue(row?.rowNumber),
      rawBadge,
      rawDate,
      badgeNo: badge.value,
      badgeType: badge.type,
      attendanceDate: date.value,
      attendanceDateIso: date.iso,
      valid: issues.length === 0,
      issues,
    };
  });
}

function attendanceIncomingValue(row, normalizedField, rawField) {
  if (!row) return "";
  return Object.hasOwn(row, normalizedField) ? row[normalizedField] : row[rawField];
}

function peopleByAttendanceBadgeKey(people) {
  const byBadge = new Map();
  for (const person of people) {
    const data = person.data || {};
    const badgeValues = [
      person.badgeNo,
      data[badgeField],
      data[ecNumberField],
    ];

    for (const value of badgeValues) {
      for (const key of attendanceBadgeKeys(value)) {
        const matches = byBadge.get(key) || [];
        if (!matches.some((match) => Number(match.id) === Number(person.id))) {
          matches.push(person);
          byBadge.set(key, matches);
        }
      }
    }
  }
  return byBadge;
}

function attendanceBadgeKeys(value) {
  const text = normalizeValue(value);
  if (!text) return [];

  const keys = new Set();
  const badge = normalizeAttendanceBadge(text);
  if (badge.value) keys.add(attendanceBadgeKey(badge.value));

  const compact = text
    .toUpperCase()
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, "");
  if (compact) keys.add(compact);

  const digits = compact.replace(/\D/g, "");
  if (/^\d+$/.test(compact) && digits) keys.add(`EC-${digits}`);
  return [...keys].filter(Boolean);
}

function attendanceBadgeKey(value) {
  const badge = normalizeAttendanceBadge(value);
  return normalizeValue(badge.value || value).toUpperCase();
}

function buildAttendanceImportPlan(sourceRows, peopleByBadge) {
  const entries = [];
  const matchedEntries = [];

  for (const source of sourceRows) {
    const entry = {
      source,
      result: "",
      message: "",
      person: null,
      oldAttendance: "",
      newAttendance: "",
      oldLastAttended: "",
      newLastAttended: "",
    };
    entries.push(entry);

    if (!source.valid) {
      entry.result = "Skipped";
      entry.message = source.issues.join(" ");
      continue;
    }

    const matches = peopleByBadge.get(attendanceBadgeKey(source.badgeNo)) || [];
    if (matches.length === 0) {
      entry.result = "Not found";
      entry.message = "No database user matched this badge number.";
      continue;
    }
    if (matches.length > 1) {
      entry.result = "Duplicate DB badge";
      entry.message = "More than one database user matched this badge number.";
      continue;
    }

    entry.person = matches[0];
    matchedEntries.push(entry);
  }

  const groups = attendanceGroupsByPerson(matchedEntries);
  const updates = [];

  for (const group of groups.values()) {
    const person = group.person;
    const oldAttendance = attendanceCount(person.data?.[attendanceField]);
    const oldLastAttended = normalizeValue(person.data?.[lastAttendedDateField]);
    const oldLastIso = attendanceDateIso(oldLastAttended);
    const newestIso = group.entries.reduce(
      (newest, entry) => latestDateIso(newest, entry.source.attendanceDateIso),
      oldLastIso
    );
    const newAttendance = oldAttendance + group.entries.length;
    const newLastAttended = newestIso ? formatAttendanceDateFromIso(newestIso) : oldLastAttended;
    const data = cleanData({
      ...(person.data || {}),
      [attendanceField]: String(newAttendance),
      [lastAttendedDateField]: newLastAttended,
    });
    const summary = summarize(data);
    const change = diffData(person.data || {}, data);

    for (const entry of group.entries) {
      entry.result = "Updated";
      entry.message = "Attendance registered.";
      entry.oldAttendance = String(oldAttendance);
      entry.newAttendance = String(newAttendance);
      entry.oldLastAttended = oldLastAttended;
      entry.newLastAttended = newLastAttended;
    }

    if (Object.keys(change).length) {
      updates.push({
        person,
        data,
        summary,
        change,
      });
    }
  }

  return { sourceRows, entries, updates };
}

function attendanceGroupsByPerson(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const key = Number(entry.person.id);
    const group = groups.get(key) || {
      person: entry.person,
      entries: [],
    };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return groups;
}

function attendanceImportResult(plan) {
  const rows = plan.entries.map(attendanceImportReportRow);
  return {
    summary: {
      uploadedRows: plan.entries.length,
      updatedRows: plan.entries.filter((entry) => entry.result === "Updated").length,
      updatedPeople: plan.updates.length,
      invalidRows: plan.entries.filter((entry) => entry.result === "Skipped").length,
      notFoundRows: plan.entries.filter((entry) => entry.result === "Not found").length,
      duplicateDbBadgeRows: plan.entries.filter((entry) => entry.result === "Duplicate DB badge").length,
    },
    rows,
  };
}

function attendanceImportReportRow(entry) {
  const source = entry.source;
  const person = entry.person;
  return {
    File: source.fileName,
    Sheet: source.sheetName,
    Row: source.rowNumber,
    "Original Badge": source.rawBadge,
    "Final Badge": source.badgeNo,
    "Badge Type": source.badgeType,
    "Attendance Date": source.attendanceDate,
    Name: person?.fullName || "",
    "DB Badge": person ? normalizeValue(person.data?.[badgeField] || person.badgeNo) : "",
    Result: entry.result,
    Message: entry.message,
    "Attendance Before": entry.oldAttendance,
    "Attendance After": entry.newAttendance,
    "Last Attended Before": entry.oldLastAttended,
    "Last Attended After": entry.newLastAttended,
  };
}

function attendanceCount(value) {
  const count = Number(normalizeValue(value));
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

function attendanceDateIso(value) {
  const date = normalizeAttendanceDate(value);
  return date.valid ? date.iso : "";
}

function latestDateIso(left, right) {
  if (!left) return right || "";
  if (!right) return left;
  return right > left ? right : left;
}

function normalizeValue(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeFieldValue(field, value) {
  const normalized = normalizeValue(value);
  if (field === verificationField) return normalizeVerificationValue(normalized);
  if (field === statusField) return normalizeStatusValue(normalized);
  if (field === genderField) return normalizeGenderValue(normalized);
  if (field === fatherNameField) return normalizeFatherNameValue(normalized);
  if (field === conditionField) return normalizeOptionValue(normalized, conditionOptions);
  if (field === initiatedField) return normalizeOptionValue(normalized, initiatedOptions);
  if (field === attendanceField) return normalizeAttendanceCountValue(normalized);
  if (dateFields.has(field)) return normalizeDateValue(normalized);
  if (departmentFields.has(field)) return normalizeDepartmentValue(normalized);
  if (placeholderTextFields.has(field)) return sanitizePlaceholderTextValue(normalized);
  return field === emailField ? sanitizeEmailValue(normalized) : normalized;
}

export function normalizeDepartmentValue(value) {
  const normalized = normalizeValue(value);
  const compact = normalized.toLowerCase().replace(/[.\s_-]+/g, "");

  if (["admin", "administration", "adminstration"].includes(compact)) {
    return "ADMINISTRATION";
  }
  if (compact === "fr" || compact === "foreignersreception") {
    return "FOREIGNERS RECEPTION";
  }
  if (compact === "mnt" || compact === "maintenance") {
    return "MAINTENANCE";
  }
  if (compact === "hrt" || compact === "horticulture") {
    return "HORTICULTURE";
  }
  if (compact === "es" || compact === "englishsatsang") {
    return "ENGLISH SATSANG";
  }
  if (compact === "baalpathi" || compact === "balpathi") {
    return "BAAL PATHI";
  }
  if (compact === "bav") {
    return "BAV";
  }
  if (compact === "madical" || compact === "medical") {
    return "MEDICAL";
  }
  if (compact === "sanitation") {
    return "SANITATION";
  }
  if (compact === "sevacollection" || compact === "sewacollection") {
    return "SEWA COLLECTION";
  }
  if (compact === "sevasamiti" || compact === "sewasamiti") {
    return "SEWA SAMITI";
  }

  return normalized.toUpperCase();
}

function normalizeDateValue(value) {
  const parsed = parseDateParts(value);
  if (!parsed) return normalizeValue(value);
  return `${parsed.day}-${monthNames[parsed.month - 1]}-${String(parsed.year).slice(-2)}`;
}

function normalizeAttendanceCountValue(value) {
  const normalized = normalizeValue(value);
  if (!normalized) return "0";
  const count = Number(normalized);
  return Number.isFinite(count) && count >= 0 ? String(Math.floor(count)) : normalized;
}

function parseDateParts(value) {
  const text = normalizeValue(value);
  if (!text) return null;

  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return validDate(Number(match[1]), Number(match[2]), Number(match[3]));

  match = text.match(/^(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{2,4})$/);
  if (match) {
    const month = monthFromText(match[2]);
    return month ? validDate(expandYear(match[3]), month, Number(match[1])) : null;
  }

  match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (match) return validDate(expandYear(match[3]), Number(match[2]), Number(match[1]));

  return null;
}

function monthFromText(value) {
  const index = monthNames.findIndex((month) => value.toLowerCase().startsWith(month));
  return index === -1 ? 0 : index + 1;
}

function expandYear(value) {
  const text = String(value);
  const year = Number(text);
  if (text.length === 4) return year;
  const currentTwoDigitYear = new Date().getFullYear() % 100;
  return year <= currentTwoDigitYear ? 2000 + year : 1900 + year;
}

function validDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function datePartsFromDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return datePartsFromDate(new Date());
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function elderlyAlertScanAsOfParts(value) {
  if (value) return datePartsFromDate(value);
  const today = new Date();
  return datePartsFromDate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0)));
}

function datePartsToIso(parts) {
  return [
    String(parts.year).padStart(4, "0"),
    String(parts.month).padStart(2, "0"),
    String(parts.day).padStart(2, "0"),
  ].join("-");
}

function dateOnlyValue(value) {
  if (!value) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return [
      String(value.getFullYear()).padStart(4, "0"),
      String(value.getMonth() + 1).padStart(2, "0"),
      String(value.getDate()).padStart(2, "0"),
    ].join("-");
  }
  return String(value).slice(0, 10);
}

function addYearsToDateParts(parts, years) {
  const targetYear = parts.year + years;
  const day = Math.min(parts.day, daysInMonth(targetYear, parts.month));
  return {
    year: targetYear,
    month: parts.month,
    day,
  };
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function ageOnDate(birthParts, asOfParts) {
  let age = asOfParts.year - birthParts.year;
  if (
    asOfParts.month < birthParts.month ||
    (asOfParts.month === birthParts.month && asOfParts.day < birthParts.day)
  ) {
    age -= 1;
  }
  return age;
}

export function sanitizeEmailValue(value) {
  const withoutLabel = normalizeValue(value).replace(
    /^\s*email\s*id\s*[:;\-]?\s*/i,
    ""
  );
  const match = withoutLabel.match(/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i);
  const email = match ? match[0] : withoutLabel.trim();
  return isGenericEmailValue(email) ? "" : email;
}

function isGenericEmailValue(value) {
  const email = normalizeValue(value).toLowerCase();
  const match = email.match(/^([a-z0-9._%+\-]+)@([a-z0-9.\-]+\.[a-z]{2,})$/);
  if (!match) return false;

  const local = match[1];
  const domain = match[2];
  const compactLocal = local.replace(/[^a-z0-9]/g, "");
  const genericLocals = new Set([
    "a",
    "abc",
    "abcd",
    "abcxyz",
    "xyz",
    "na",
    "noemail",
    "noemailid",
    "test",
  ]);
  const genericDomains = new Set(["xyz.com", "na.com"]);
  const commonDomains = new Set(["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com"]);

  if (genericDomains.has(domain)) return true;
  if (domain === "abc.com" && genericLocals.has(compactLocal)) return true;
  return commonDomains.has(domain) && genericLocals.has(compactLocal);
}

function sanitizePlaceholderTextValue(value) {
  const normalized = normalizeValue(value);
  return isPlaceholderTextValue(normalized) ? "" : normalized;
}

function isPlaceholderTextValue(value) {
  const compact = normalizeValue(value).toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!compact) return false;
  return placeholderTextValues.has(compact);
}

function normalizeStatusValue(value) {
  const normalized = normalizeValue(value).toUpperCase();
  return statusOptions.includes(normalized) ? normalized : normalized;
}

export function normalizeGenderValue(value) {
  const normalized = normalizeValue(value);
  const comparable = normalized.toUpperCase();
  if (comparable === "MALE" || comparable === "M") return "M";
  if (comparable === "FEMALE" || comparable === "F") return "F";
  return normalized;
}

export function normalizeFatherNameValue(value) {
  const normalized = normalizeValue(value);
  if (!normalized) return "";

  return normalized
    .replace(/\b[CDSW]\s*\/\s*O\b/gi, " ")
    .replace(/[()[\]{}]/g, " ")
    .replace(/[,\-/]+/g, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean)
    .filter((word) => !fatherNameNoiseWords.has(word.replace(/[^A-Za-z]+/g, "").toUpperCase()))
    .slice(0, 3)
    .join(" ");
}

function normalizeOptionValue(value, options) {
  const normalized = normalizeValue(value);
  const match = options.find((option) => option.toLowerCase() === normalized.toLowerCase());
  return match || normalized;
}

export function normalizeVerificationValue(value) {
  const normalized = normalizeValue(value);
  const comparable = normalized.toLowerCase();
  if (comparable === "" || comparable === "none" || comparable === "to-be-attended") {
    return "None";
  }
  if (comparable === "attended-ok" || comparable === "verification done") {
    return "Verification Done";
  }
  if (comparable === "attended-not-ok" || comparable === "rectification done") {
    return "Rectification Done";
  }
  return verificationOptions.includes(normalized) ? normalized : "None";
}

function summarize(data) {
  const fullName = [
    data["First Name"],
    data["Middle Name"],
    data["Last Name"],
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    fullName,
    badgeNo: data["Badge no."] || "",
    department:
      data["Sewa Dept - Local Centre"] ||
      data["Sewa Dept - Major Centre"] ||
      "",
    phoneNumber: data["Mobile No"] || "",
  };
}

function emptyData() {
  const data = Object.fromEntries(fields.map((field) => [field, ""]));
  if (fields.includes(attendanceField)) data[attendanceField] = "0";
  return data;
}

async function nextSerialNumberPostgres(client, badgeNo) {
  const group = requireBadgeSerialGroup(badgeNo);
  const badgePattern = `${group}%`;
  const { rows } = await client.query(
    `
      SELECT
        COUNT(*)::int AS total,
        COALESCE(MAX(
          CASE
            WHEN $1 = 'PR' AND data->>$2 ~ '^[0-9]+$' THEN (data->>$2)::int
            WHEN $1 = 'EC' AND data->>$2 ~* '^S[0-9]+$' THEN substring(data->>$2 from 2)::int
            ELSE NULL
          END
        ), 0)::int AS max_serial
      FROM people
      WHERE upper(coalesce(data->>$3, badge_no, '')) LIKE $4
    `,
    [group, serialField, badgeField, badgePattern]
  );
  return serialForBadgeGroup(group, Math.max(rows[0]?.max_serial || 0, rows[0]?.total || 0) + 1);
}

function nextSerialNumberSqlite(db, badgeNo) {
  const group = requireBadgeSerialGroup(badgeNo);
  const rows = db.prepare("SELECT data FROM people").all();
  let maxSerial = 0;
  let total = 0;
  for (const row of rows) {
    const data = JSON.parse(row.data);
    if (badgeSerialGroup(data[badgeField]) !== group) continue;
    total += 1;
    const serialNumber = serialNumberForGroup(data[serialField], group);
    if (serialNumber) maxSerial = Math.max(maxSerial, serialNumber);
  }
  return serialForBadgeGroup(group, Math.max(maxSerial, total) + 1);
}

async function assertBadgeNumberAvailablePostgres(client, badgeNo) {
  const normalizedBadge = normalizeValue(badgeNo);
  if (!normalizedBadge) return;

  const { rows } = await client.query(
    `
      SELECT id
      FROM people
      WHERE deleted_at IS NULL
        AND (
          lower(trim(coalesce(badge_no, ''))) = lower(trim($1))
          OR lower(trim(coalesce(data->>$2, ''))) = lower(trim($1))
        )
      LIMIT 1
    `,
    [normalizedBadge, badgeField]
  );
  if (rows.length) {
    throw statusError(409, "Badge number already exists.");
  }
}

function assertBadgeNumberAvailableSqlite(db, badgeNo) {
  const normalizedBadge = normalizeValue(badgeNo).toLowerCase();
  if (!normalizedBadge) return;

  const rows = db
    .prepare("SELECT id, badge_no, data FROM people WHERE deleted_at IS NULL")
    .all();
  for (const row of rows) {
    const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    const existingBadge = normalizeValue(row.badge_no || data?.[badgeField]).toLowerCase();
    if (existingBadge === normalizedBadge) {
      throw statusError(409, "Badge number already exists.");
    }
  }
}

function buildSerialAssignments(people) {
  return ["PR", "EC"].flatMap((group) =>
    people
      .filter((person) => badgeSerialGroup(person.data?.[badgeField] || person.badgeNo) === group)
      .sort(comparePeopleForSerialNumber)
      .map((person, index) => ({
        group,
        person,
        oldSerial: normalizeValue(person.data?.[serialField]),
        newSerial: serialForBadgeGroup(group, index + 1),
      }))
  );
}

function serialGroupSummary(assignments) {
  return ["PR", "EC"].reduce((summary, group) => {
    const groupAssignments = assignments.filter((assignment) => assignment.group === group);
    summary[group] = {
      total: groupAssignments.length,
      first: groupAssignments[0]
        ? serialPreview(groupAssignments[0].person, groupAssignments[0].newSerial)
        : null,
      last: groupAssignments.length
        ? serialPreview(groupAssignments[groupAssignments.length - 1].person, groupAssignments[groupAssignments.length - 1].newSerial)
        : null,
    };
    return summary;
  }, {});
}

function badgeSerialGroup(badgeNo) {
  const badge = normalizeValue(badgeNo).toUpperCase();
  if (badge.startsWith("PR")) return "PR";
  if (badge.startsWith("EC")) return "EC";
  return "";
}

function requireBadgeSerialGroup(badgeNo) {
  const group = badgeSerialGroup(badgeNo);
  if (!group) {
    throw statusError(400, "Badge no. must start with PR or EC before S No can be assigned.");
  }
  return group;
}

function serialForBadgeGroup(group, index) {
  return group === "EC" ? `S${index}` : String(index);
}

function serialNumberForGroup(serialNo, group) {
  const serial = normalizeValue(serialNo);
  if (group === "PR") {
    return /^\d+$/.test(serial) ? Number(serial) : 0;
  }
  const match = serial.match(/^S(\d+)$/i);
  return match ? Number(match[1]) : 0;
}

function dataFromAuditSnapshot(change, fallbackData = {}) {
  const data = {};
  for (const field of fields) {
    const fieldChange = change?.[field];
    data[field] =
      fieldChange && Object.hasOwn(fieldChange, "old")
        ? fieldChange.old
        : fallbackData[field] || "";
  }
  return cleanData(data);
}

function rowToPerson(row) {
  return {
    id: Number(row.id),
    fullName: row.full_name,
    badgeNo: row.badge_no || "",
    department: row.department || "",
    phoneNumber: row.phone_number || "",
    updatedAt: row.updated_at || "",
    deletedAt: row.deleted_at || "",
    data: typeof row.data === "string" ? JSON.parse(row.data) : row.data,
  };
}

function rowToElderlyAlert(row) {
  const person = rowToPerson(row);
  const data = person.data || {};
  const birthDate = normalizeDateValue(data[birthDateField] || row.alert_birth_date);
  const birthParts = parseDateParts(birthDate);

  return {
    id: Number(row.alert_id),
    personId: Number(row.person_id),
    name: person.fullName || row.alert_name || "(No name)",
    badgeNo: normalizeValue(data[badgeField] || person.badgeNo || row.alert_badge_no),
    birthDate,
    turns70On: dateOnlyValue(row.turns_70_on),
    age: birthParts ? ageOnDate(birthParts, datePartsFromDate(new Date())) : null,
    status: normalizeStatusValue(data[statusField]),
    detectedAt: row.detected_at || "",
  };
}

function rowToAuditLog(row) {
  return {
    id: Number(row.id),
    personId: Number(row.person_id),
    name: row.name || "",
    badgeNo: row.badge_no || "",
    changedBy: row.changed_by || "system",
    action: row.action || "update",
    change: typeof row.change === "string" ? JSON.parse(row.change) : row.change,
    createdAt: row.created_at || "",
    restorable: Boolean(row.restorable),
  };
}

function rowToPersonImageMetadata(row) {
  return {
    id: Number(row.id),
    personId: Number(row.person_id),
    badgeNo: row.badge_no || "",
    objectKey: row.object_key || "",
    contentType: row.content_type || "",
    sizeBytes: Number(row.size_bytes || 0),
    etag: row.etag || "",
    uploadedBy: row.uploaded_by || "system",
    createdAt: row.created_at || "",
    updatedAt: row.updated_at || "",
  };
}

function imageFileNameFromObjectKey(value) {
  return String(value || "").split("/").filter(Boolean).pop() || "";
}

function auditLogSelectSql(whereClause = "", limitClause = "") {
  return `
    SELECT
      a.id,
      a.person_id,
      a.name,
      a.badge_no,
      a.changed_by,
      a.action,
      a."change",
      a.created_at,
      CASE
        WHEN a.action = 'delete'
          AND p.deleted_at IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM audit_logs AS newer
            WHERE newer.person_id = a.person_id
              AND newer.action IN ('delete', 'restore')
              AND (
                newer.created_at > a.created_at
                OR (newer.created_at = a.created_at AND newer.id > a.id)
              )
          )
        THEN TRUE
        ELSE FALSE
      END AS restorable
    FROM audit_logs AS a
    LEFT JOIN people AS p ON p.id = a.person_id
    ${whereClause}
    ORDER BY a.created_at DESC, a.id DESC
    ${limitClause}
  `;
}

function normalizeChangedBy(value) {
  return String(value || "system").trim() || "system";
}

function statusError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

async function applyPersonUpdateBatchPostgres(client, batch, changedBy) {
  const values = [];
  const placeholders = batch.map((update, index) => {
    const offset = index * 7;
    values.push(
      update.person.id,
      update.summary.fullName,
      update.summary.badgeNo,
      update.summary.department,
      update.summary.phoneNumber,
      update.data,
      update.change
    );
    return `($${offset + 1}::bigint, $${offset + 2}::text, $${offset + 3}::text, $${offset + 4}::text, $${offset + 5}::text, $${offset + 6}::jsonb, $${offset + 7}::jsonb)`;
  });
  const changedByIndex = values.length + 1;
  values.push(changedBy);

  await client.query(
    `
      WITH updates(id, full_name, badge_no, department, phone_number, data, audit_change) AS (
        VALUES ${placeholders.join(", ")}
      ),
      changed AS (
        UPDATE people AS p
        SET full_name = u.full_name,
            badge_no = u.badge_no,
            department = u.department,
            phone_number = u.phone_number,
            data = u.data,
            updated_at = NOW()
        FROM updates AS u
        WHERE p.id = u.id
          AND p.deleted_at IS NULL
        RETURNING u.id, u.full_name, u.badge_no, u.audit_change
      )
      INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
      SELECT id, full_name, badge_no, $${changedByIndex}, 'update', audit_change
      FROM changed
    `,
    values
  );
}

function applyPersonUpdateBatchSqlite(db, batch, changedBy) {
  const updatePersonRecord = db.prepare(`
    UPDATE people
    SET full_name = ?,
        badge_no = ?,
        department = ?,
        phone_number = ?,
        data = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
      AND deleted_at IS NULL
  `);
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (person_id, name, badge_no, changed_by, action, "change")
    VALUES (?, ?, ?, ?, 'update', ?)
  `);

  for (const update of batch) {
    updatePersonRecord.run(
      update.summary.fullName,
      update.summary.badgeNo,
      update.summary.department,
      update.summary.phoneNumber,
      JSON.stringify(update.data),
      update.person.id
    );
    insertAudit.run(
      update.person.id,
      update.summary.fullName,
      update.summary.badgeNo,
      changedBy,
      JSON.stringify(update.change)
    );
  }
}

function comparePeopleForSerialNumber(a, b) {
  const badgeA = normalizeValue(a.data?.[badgeField] || a.badgeNo);
  const badgeB = normalizeValue(b.data?.[badgeField] || b.badgeNo);

  if (badgeA && badgeB) {
    const badgeCompare = badgeA.localeCompare(badgeB, "en", {
      numeric: true,
      sensitivity: "base",
    });
    if (badgeCompare !== 0) return badgeCompare;
  } else if (badgeA) {
    return -1;
  } else if (badgeB) {
    return 1;
  }

  const nameCompare = normalizeValue(a.fullName).localeCompare(normalizeValue(b.fullName), "en", {
    numeric: true,
    sensitivity: "base",
  });
  if (nameCompare !== 0) return nameCompare;

  return a.id - b.id;
}

function serialPreview(person, serial) {
  return {
    id: person.id,
    serial: String(serial),
    badgeNo: normalizeValue(person.data?.[badgeField] || person.badgeNo),
    name: person.fullName || "",
  };
}

function toSummary(person) {
  return {
    id: person.id,
    name: person.fullName || "(No name)",
    badgeNo: person.badgeNo,
    condition: normalizeValue(person.data?.[conditionField]),
    department: person.department,
    phoneNumber: person.phoneNumber,
  };
}

function emptyDataQualityFieldSummary(definition) {
  return {
    key: definition.key,
    label: definition.label,
    groups: Object.fromEntries(
      dataQualityGroups.map((group) => [
        group.key,
        Object.fromEntries(dataQualityIssueTypes.map((issueType) => [issueType.key, 0])),
      ])
    ),
    totals: Object.fromEntries(dataQualityIssueTypes.map((issueType) => [issueType.key, 0])),
  };
}

function dataQualityGroupForPerson(person) {
  return dataQualityGroupForStatus(normalizeVerificationValue(person.data?.[verificationField]));
}

function personBadgeNo(person) {
  return normalizeValue(person.data?.[badgeField] || person.badgeNo);
}

function badgePrefixForPerson(person) {
  const badge = personBadgeNo(person).toUpperCase();
  if (badge.startsWith("EC")) return "EC";
  if (badge.startsWith("PR")) return "PR";
  return "other";
}

function isPrBadgePerson(person) {
  return badgePrefixForPerson(person) === "PR";
}

function isDataQualityBadgePerson(person) {
  return ["EC", "PR"].includes(badgePrefixForPerson(person));
}

function isElderlyStatusPerson(person) {
  return normalizeStatusValue(person.data?.[statusField]) === "ELDERLY";
}

function isElderlyAlertResolvedStatus(value) {
  return elderlyAlertResolvedStatuses.has(normalizeStatusValue(value));
}

function dataQualityGroupForStatus(status) {
  return dataQualityGroupByStatus.get(status) || null;
}

function dataQualityIssuePayload(fieldDefinition, issueType) {
  if (fieldDefinition.key === "photo" && issueType.key === "blank") {
    return { ...issueType, label: "Missing" };
  }
  return issueType;
}

function dataQualityDetailsForField(person, definition, validOptions, context = {}) {
  if (definition.key === "photo") {
    if (context.photoPersonIds?.has(Number(person.id))) {
      return { issueType: "", rows: [] };
    }
    return {
      issueType: "blank",
      rows: [
        {
          field: "Photo",
          value: "",
          issue: "blank",
        },
      ],
    };
  }

  const values = definition.fields.map((field) => ({
    field,
    value: normalizeValue(person.data?.[field]),
  }));
  const filledValues = values.filter((entry) => entry.value);

  if (filledValues.length === 0) {
    return {
      issueType: "blank",
      rows: [
        {
          field: definition.blankLabel || definition.fields[0],
          value: "",
          issue: "blank",
        },
      ],
    };
  }

  const mismatches = filledValues.filter((entry) => !validOptions.has(entry.value));
  if (mismatches.length === 0) {
    return { issueType: "", rows: [] };
  }

  return {
    issueType: "mismatch",
    rows: mismatches.map((entry) => ({
      field: entry.field,
      value: entry.value,
      issue: "mismatch",
    })),
  };
}

function dataQualityOptionSets() {
  if (dataQualityOptionSetsCache) return dataQualityOptionSetsCache;

  dataQualityOptionSetsCache = new Map();
  for (const definition of dataQualityFields) {
    const options = new Set();
    for (const value of dataQualityOptionsForField(definition)) {
      const normalized = normalizeValue(value);
      if (normalized) options.add(normalized);
    }
    dataQualityOptionSetsCache.set(definition.key, options);
  }
  return dataQualityOptionSetsCache;
}

function dataQualityOptionsForField(definition) {
  if (definition.key === "skills") {
    return [
      ...(dropdownOptions["Skills - 1"] || []),
      ...(dropdownOptions["Skills - 2"] || []),
    ];
  }
  if (definition.key === "state") return locationOptions.states || [];
  if (definition.key === "district") return Object.values(locationOptions.districtsByState || {}).flat();
  if (definition.key === "city") {
    return Object.values(locationOptions.citiesByStateDistrict || {})
      .flatMap((districts) => Object.values(districts || {}).flat());
  }
  return dropdownOptions[definition.fields[0]] || [];
}

function compareDataQualityPeople(a, b) {
  const statusCompare = normalizeValue(a.verificationStatus).localeCompare(normalizeValue(b.verificationStatus), "en", {
    sensitivity: "base",
  });
  if (statusCompare !== 0) return statusCompare;

  const badgeCompare = normalizeValue(a.badgeNo).localeCompare(normalizeValue(b.badgeNo), "en", {
    numeric: true,
    sensitivity: "base",
  });
  if (badgeCompare !== 0) return badgeCompare;

  return normalizeValue(a.name).localeCompare(normalizeValue(b.name), "en", {
    numeric: true,
    sensitivity: "base",
  });
}

function compareVerificationPeople(a, b) {
  const badgeCompare = normalizeValue(a.badgeNo).localeCompare(normalizeValue(b.badgeNo), "en", {
    numeric: true,
    sensitivity: "base",
  });
  if (badgeCompare !== 0) return badgeCompare;

  return normalizeValue(a.name).localeCompare(normalizeValue(b.name), "en", {
    numeric: true,
    sensitivity: "base",
  });
}

function verificationStatusListDefinition(status) {
  const normalized = normalizeValue(status || "notAttended");
  if (!normalized || normalized === "notAttended") {
    return { key: "notAttended", label: "Not attended" };
  }
  return null;
}

function verificationStatusKey(person) {
  const status = normalizeVerificationValue(person.data?.[verificationField]);
  if (status === "Rectification Done") return "rectified";
  if (status === "Verification Done") return "attended";
  return "notAttended";
}

function toVerificationListSummary(person) {
  return {
    ...toSummary(person),
    badgeNo: personBadgeNo(person),
    verificationStatus: normalizeVerificationValue(person.data?.[verificationField]),
  };
}

function notAttendedSummaryGroups(counts) {
  return notAttendedBadgeGroups.map((group) => ({
    ...group,
    count: counts.notAttendedByBadgePrefix?.[group.key] || 0,
  }));
}

function normalizeSearch(value) {
  return String(value || "").trim().toLowerCase();
}

function matchesQuery(person, query, field) {
  if (!query) return true;

  if (field === "All fields") {
    return [
      person.fullName,
      person.badgeNo,
      person.department,
      person.phoneNumber,
      ...Object.values(person.data),
    ].some((value) => normalizeSearch(value).includes(query));
  }

  return normalizeSearch(person.data[field]).includes(query);
}

function diffData(before, after) {
  const change = {};
  for (const field of fields) {
    const oldValue = normalizeValue(before?.[field]);
    const newValue = normalizeValue(after?.[field]);
    if (oldValue !== newValue) {
      change[field] = {
        old: oldValue,
        new: newValue,
      };
    }
  }
  return change;
}

function getDepartmentOptions(people) {
  const counts = new Map();
  for (const person of people) {
    const department = person.department || "";
    counts.set(department, (counts.get(department) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([department, total]) => ({
      department,
      label: department || "(blank)",
      total,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function allLocationDistricts() {
  return uniqueSorted(Object.values(locationOptions.districtsByState || {}).flat());
}

function allLocationCitiesForDistrict(district) {
  const cities = [];
  for (const districts of Object.values(locationOptions.citiesByStateDistrict || {})) {
    cities.push(...(districts?.[district] || []));
  }
  return uniqueSorted(cities);
}

function findOption(value, options = []) {
  const normalized = normalizeSearch(value);
  if (!normalized) return "";
  return options.find((option) => normalizeSearch(option) === normalized) || "";
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }));
}

function countStatuses(people) {
  const counts = {
    attended: 0,
    rectified: 0,
    notAttended: 0,
    notAttendedByBadgePrefix: {
      EC: 0,
      PR: 0,
      other: 0,
    },
  };

  for (const person of people) {
    const status = normalizeVerificationValue(person.data?.[verificationField]);
    if (status === "Rectification Done") {
      counts.attended += 1;
      counts.rectified += 1;
    } else if (status === "Verification Done") {
      counts.attended += 1;
    } else {
      counts.notAttended += 1;
      const badgePrefix = badgePrefixForPerson(person);
      counts.notAttendedByBadgePrefix[badgePrefix] += 1;
    }
  }

  return counts;
}
