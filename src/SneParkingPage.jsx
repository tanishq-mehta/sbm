import { useState } from "react";
import { isPusaRoad, pusaRoad, transferStatuses } from "../shared/sne-parking.mjs";
import { apiFetch, downloadWorkbook } from "./api.js";

const endpoint = "/api/sne-parking";
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default function SneParkingPage({ token }) {
  const [cardNumber, setCardNumber] = useState("");
  const [lookup, setLookup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function findCard(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const card = cardNumber.trim().toUpperCase();
      const { record } = await apiFetch(`${endpoint}?cardNumber=${encodeURIComponent(card)}`, { token });
      setLookup({ card, record });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function changeCard() {
    setLookup(null);
    setCardNumber("");
  }

  return (
    <main className="page sne-page">
      <section className="page-heading">
        <h1>SNE parking</h1>
        <button className="secondary-button" onClick={() => (window.location.hash = "#/home")}>
          Back to search
        </button>
      </section>

      {lookup ? (
        <ParkingForm token={token} lookup={lookup} onChangeCard={changeCard} />
      ) : (
        <form className="sne-lookup" onSubmit={findCard}>
          <label>
            Card number
            <input
              autoFocus
              required
              autoComplete="off"
              value={cardNumber}
              onChange={(event) => setCardNumber(event.target.value)}
              disabled={loading}
              aria-describedby="card-help"
            />
          </label>
          <button className="primary-button" disabled={loading || !cardNumber.trim()}>
            {loading ? "Looking up…" : "Look up card"}
          </button>
          <p className="result-note" id="card-help">Look up a card to load saved details or start a new application.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      )}
      <ParkingDownloads token={token} />
    </main>
  );
}

function ParkingDownloads({ token }) {
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");

  async function download(report) {
    setDownloading(report);
    setError("");
    try {
      const filename = `sne-parking-${report}.xlsx`;
      await downloadWorkbook(`/api/export/${filename}`, token, filename);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading("");
    }
  }

  return (
    <section className="sne-downloads" aria-labelledby="sne-download-title">
      <h2 id="sne-download-title">Download Excel</h2>
      <div className="field-grid">
        {[
          ["applications", "Applied", "Pusa Road applicants and applicants with a completed transfer."],
          ["pending-transfers", "Pending transfers", "Applicants whose transfer still needs to be raised."],
        ].map(([report, title, description]) => (
          <div key={report}>
            <button
              type="button"
              className="secondary-button"
              disabled={Boolean(downloading)}
              onClick={() => download(report)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
              </svg>
              {downloading === report ? "Preparing…" : title}
            </button>
            <p className="result-note">{description}</p>
          </div>
        ))}
      </div>
      {error && <p className="form-error wide" role="alert">{error}</p>}
    </section>
  );
}

function ParkingForm({ token, lookup, onChangeCard }) {
  const [saved, setSaved] = useState(lookup.record);
  const [form, setForm] = useState(lookup.record || { cardNumber: lookup.card });
  const [action, setAction] = useState("");
  const saving = Boolean(action);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const applied = Boolean(saved?.appliedAt);
  const local = isPusaRoad(form.center || "");
  const changed = Object.keys(form).some((key) => key !== "cardNumber" && (form[key] ?? "") !== (saved?.[key] ?? ""));

  function field(key) {
    return {
      name: key,
      value: form[key] ?? "",
      onChange(event) {
        const value = event.target.value;
        setForm((previous) => ({ ...previous, [key]: value }));
        setError("");
        setNotice("");
      },
    };
  }

  function changeCard() {
    if (changed && !window.confirm("Discard unsaved changes and look up another card?")) return;
    onChangeCard();
  }

  async function submit(method, data, message) {
    setError("");
    setNotice("");
    setAction(method);
    try {
      const { record } = await apiFetch(endpoint, {
        token,
        method,
        body: JSON.stringify(data),
      });
      setSaved(record);
      setForm(record);
      setNotice(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setAction("");
    }
  }

  function save(event) {
    event.preventDefault();
    const apply = event.nativeEvent.submitter?.value === "apply";
    const data = { ...form, newCard: !saved, transferStatus: local ? null : form.transferStatus };
    if (apply) return submit("POST", data, "Application submitted.");
    return submit("PUT", data, applied ? "Changes saved." : "Details saved without applying.");
  }

  function deleteApplication() {
    const { name, cardNumber, appliedAt, updatedAt } = saved;
    const warning = changed ? " Unsaved changes will be discarded." : "";
    if (!window.confirm(
      `Delete the parking application for ${name} (card ${cardNumber})? The saved card details will be kept.${warning}`
    )) return;
    return submit("DELETE", { cardNumber, appliedAt, updatedAt }, "Application deleted. Card details kept.");
  }

  return (
    <form className="record-form sne-form" autoComplete="off" onSubmit={save}>
      <section className="sne-summary">
        <div>
          <p className="eyebrow">{applied ? "Applied" : saved ? "Not applied" : "New card"}</p>
          <h2>Card number {form.cardNumber}</h2>
        </div>
        <dl>
          <div>
            <dt>Applied date</dt>
            <dd>{applied ? dateFormat.format(new Date(saved.appliedAt)) : "—"}</dd>
          </div>
          <div>
            <dt>Last updated date</dt>
            <dd>{saved?.updatedAt ? dateFormat.format(new Date(saved.updatedAt)) : "—"}</dd>
          </div>
        </dl>
        <button type="button" className="secondary-button compact" onClick={changeCard} disabled={saving}>
          Change card
        </button>
      </section>

      <fieldset disabled={saving}>
        <legend>Applicant details</legend>
        <div className="field-grid">
          <label>
            Name *
            <input required {...field("name")} />
          </label>
          <label>
            Applied by
            <input placeholder="Name of person submitting the form" {...field("appliedBy")} />
          </label>
          <label>
            Self contact number *
            <input type="tel" required {...field("selfContact")} />
          </label>
          <label>
            Other contact number (optional)
            <input type="tel" {...field("otherContact")} />
          </label>
          <label>
            Center
            <input list="sne-centers" {...field("center")} />
            <datalist id="sne-centers">
              <option value={pusaRoad} />
            </datalist>
          </label>
          {local ? (
            <p className="result-note sne-local">No transfer required for Pusa Road.</p>
          ) : (
            <label>
              Transfer status *
              <select required {...field("transferStatus")}>
                <option value="">Select status</option>
                {transferStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          )}
        </div>
      </fieldset>

      <fieldset disabled={saving}>
        <legend>Optional details</legend>
        <div className="field-grid">
          <div className="span-2 sne-personal">
            <label>
              Gender
              <select {...field("gender")}>
                <option value="">Select gender</option>
                <option value="F">Female</option>
                <option value="M">Male</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label>
              Age
              <input inputMode="numeric" {...field("age")} />
            </label>
            <label>
              City
              <input {...field("city")} />
            </label>
          </div>
          <label>
            Address line 2
            <input {...field("addressLine2")} />
          </label>
          <label>
            Address line 3
            <input {...field("addressLine3")} />
          </label>
        </div>
      </fieldset>

      <div className="form-actions">
        {applied && (
          <button type="button" className="danger-button" onClick={deleteApplication} disabled={saving}>
            {action === "DELETE" ? "Deleting…" : "Delete application"}
          </button>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}
        <button
          type="submit"
          value="save"
          className={applied ? "primary-button" : "secondary-button"}
          disabled={saving || !changed}
        >
          {action === "PUT" ? "Saving…" : applied ? "Save changes" : "Save changes (without applying)"}
        </button>
        {!applied && (
          <button type="submit" value="apply" className="primary-button" disabled={saving}>
            {action === "POST" ? "Applying…" : "Apply"}
          </button>
        )}
      </div>
    </form>
  );
}
