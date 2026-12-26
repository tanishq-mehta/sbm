import { useState } from "react";
import { isPusaRoad, pusaRoad, transferStatuses } from "../shared/sne-parking.mjs";
import { apiFetch } from "./api.js";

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
    </main>
  );
}

function ParkingForm({ token, lookup, onChangeCard }) {
  const [saved, setSaved] = useState(lookup.record);
  const [form, setForm] = useState(lookup.record || { cardNumber: lookup.card });
  const [saving, setSaving] = useState(false);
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

  async function save(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const { record } = await apiFetch(endpoint, {
        token,
        method: applied ? "PUT" : "POST",
        body: JSON.stringify({ ...form, transferStatus: local ? null : form.transferStatus }),
      });
      setSaved(record);
      setForm(record);
      setNotice(applied ? "Changes saved." : "Application submitted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="record-form sne-form" autoComplete="off" onSubmit={save}>
      <section className="sne-summary">
        <div>
          <p className="eyebrow">{applied ? "Applied" : saved ? "Card found" : "New card"}</p>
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
          <label className="span-2">
            Name *
            <input required {...field("name")} />
          </label>
          <label>
            Self contact number *
            <input type="tel" required {...field("selfContact")} />
          </label>
          <label>
            Other contact number *
            <input type="tel" required {...field("otherContact")} />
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
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}
        <button className="primary-button" disabled={saving || (applied && !changed)}>
          {saving ? "Saving…" : applied ? "Save changes" : "Apply"}
        </button>
      </div>
    </form>
  );
}
