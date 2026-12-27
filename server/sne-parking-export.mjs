import { createWorkbookBuffer } from "./xlsx.mjs";

const exportColumns = [
  ["cardNumber", "Card number", 19],
  ["name", "Name", 32],
  ["center", "Center", 24],
  ["transferStatus", "Transfer status", 21],
  ["selfContact", "Self contact number", 25],
  ["otherContact", "Other contact number", 26],
  ["appliedBy", "Applied by", 30],
  ["appliedAt", "Applied date (IST)", 24],
  ["updatedAt", "Last updated date (IST)", 29],
  ["gender", "Gender", 14],
  ["age", "Age", 10],
  ["city", "City", 24],
  ["addressLine2", "Address line 2", 42],
  ["addressLine3", "Address line 3", 42],
];

function excelDate(value) {
  if (!value) return "";
  // Excel stores timezone-free days since 1899-12-30. Match the form's India time (UTC+05:30).
  const days = (Date.parse(value) - Date.UTC(1899, 11, 30)) / 86_400_000;
  return { value: days + 5.5 / 24, numberFormat: "yyyy-mm-dd hh:mm" };
}

export function sneParkingWorkbook(records, { pendingOnly = false } = {}) {
  return createWorkbookBuffer({
    sheetName: pendingOnly ? "Pending transfers" : "All applications",
    headers: exportColumns.map(([, title]) => title),
    widths: exportColumns.map(([, , width]) => width),
    autoFilter: true,
    rows: records.map((record) => exportColumns.map(([key]) =>
      key === "appliedAt" || key === "updatedAt" ? excelDate(record[key]) : record[key] ?? ""
    )),
  });
}
