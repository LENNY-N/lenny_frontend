import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
import {
  submitProposal,
  withdrawProposal,
  getMyProposals,
  rememberProposal,
  forgetProposal,
} from "../api/providerJobs.js";
import { PROPOSAL_TEXT, supportsWeekly } from "../utils/jobText.js";
import { getCategories } from "../api/profiles.js";
import { openConversation } from "../api/social.js";
import useVerification from "../utils/verification.js";
// Form where the provider sends a price and a timeline for a job. If a proposal was already sent it can be withdrawn.
export default function ProposalForm({ requestId, onChange, existing, categoryId }) {
  const t = useT();
  const nav = useNavigate();
  const [weeklyOk, setWeeklyOk] = useState(false);
  useEffect(() => {
    if (!categoryId) return;
    let alive = true;
    getCategories()
      .then((c) => alive && setWeeklyOk(supportsWeekly(c, categoryId)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [categoryId]);
  const [verification] = useVerification();
  const approved = verification === "approved";
  const [sent, setSent] = useState(() => {
    const local = getMyProposals()[requestId];
    if (existing && existing.status === "PENDING")
      return local && local.id === existing.id ? local : { id: existing.id };
    if (existing || existing === null) return null;
    return local || null;
  });
  const [f, setF] = useState({ price: "", timeline: "", message: "", conditions: "", weekly: "1" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  // Changes one field of the form.
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  // Checks the fields, sends the proposal, and remembers it in the browser.
  async function submit(e) {
    e.preventDefault();
    if (!approved || busy) return;
    const er = {};
    if (!(Number(f.price) > 0)) er.price = t("Enter a price above 0.");
    if (f.timeline.trim().length < 2) er.timeline = t("Describe the expected timeline.");
    if (f.message.trim().length < 10) er.message = t("Write a message of at least 10 characters.");
    if (f.conditions.length > 2e3) er.conditions = t("Use 2000 characters or fewer.");
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const p = await submitProposal(requestId, {
        proposedPrice: Number(f.price),
        expectedTimeline: f.timeline.trim(),
        providerMessage: f.message.trim(),
        conditions: f.conditions.trim() || null,
        ...(weeklyOk && Number(f.weekly) > 1 ? { weeklyOccurrences: Number(f.weekly) } : {}),
      });
      rememberProposal(requestId, p);
      setSent(getMyProposals()[requestId]);
      onChange && onChange();
    } catch (ex) {
      setErrors({ form: requestError(ex, t) });
    } finally {
      setBusy(false);
    }
  }
  // Withdraws the proposal and forgets the saved copy.
  async function withdraw() {
    setBusy(true);
    try {
      await withdrawProposal(sent.id);
      forgetProposal(requestId);
      setSent(null);
      onChange && onChange();
    } catch (ex) {
      setErrors({ form: requestError(ex, t) });
    } finally {
      setBusy(false);
    }
  }
  // Shows the error text of one field.
  const err = (k) =>
    errors[k] && (
      <p className="pj-error" role="alert">
        {errors[k]}
      </p>
    );
  if (!sent && existing && PROPOSAL_TEXT[existing.status] && ["ACCEPTED", "REJECTED"].includes(existing.status)) {
    return (
      <section className="fjd-card pjp-sent">
        <h2 className="fjd-h2">{t("Your proposal")}</h2>
        <p className="pjp-note" role="status">
          {t(PROPOSAL_TEXT[existing.status])}
        </p>
      </section>
    );
  }
  if (sent) {
    return (
      <section className="fjd-card pjp-sent">
        <h2 className="fjd-h2">{t("Your proposal")}</h2>
        <p className="pjp-note" role="status">
          {t("Proposal sent")}
        </p>
        {sent.price != null && (
          <dl className="pjp-sum">
            <div>
              <dt>{t("Your price (ETB)")}</dt>
              <dd>{sent.price}</dd>
            </div>
            <div>
              <dt>{t("Expected timeline")}</dt>
              <dd>{sent.timeline}</dd>
            </div>
            {sent.weekly > 1 && (
              <div>
                <dt>{t("Weekly sessions")}</dt>
                <dd>{sent.weekly}</dd>
              </div>
            )}
          </dl>
        )}
        {errors.form && (
          <p className="pj-error" role="alert">
            {errors.form}
          </p>
        )}
        <div className="pjp-actions">
        {sent.id && (
          <button
            type="button"
            className="pjp-msg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const c = await openConversation({ proposalId: sent.id });
                nav(`/messages?c=${c.id}`);
              } catch (ex) {
                setErrors({ form: requestError(ex, t) });
                setBusy(false);
              }
            }}
          >
            {t("Message customer")}
          </button>
        )}
        <button type="button" className="pjp-withdraw" onClick={withdraw} disabled={busy}>
          {t("Withdraw proposal")}
        </button>
        </div>
      </section>
    );
  }
  return (
    <form className="fjd-card" onSubmit={submit} noValidate>
      <h2 className="fjd-h2">{t("Send a proposal")}</h2>
      <div className="pj-field">
        <label htmlFor="pf-price">{t("Your price (ETB)")}</label>
        <input
          id="pf-price"
          type="number"
          min="0"
          step="any"
          value={f.price}
          onChange={(e) => set("price", e.target.value)}
        />
        {err("price")}
      </div>
      {weeklyOk && (
        <div className="pj-field">
          <label htmlFor="pf-weekly">{t("Weekly sessions")}</label>
          <select id="pf-weekly" value={f.weekly} onChange={(e) => set("weekly", e.target.value)}>
            <option value="1">{t("One visit")}</option>
            {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>
                {n} {t("weekly sessions")}
              </option>
            ))}
          </select>
          <p className="pj-hint">{t("The price you enter covers every session.")}</p>
        </div>
      )}
      <div className="pj-field">
        <label htmlFor="pf-time">{t("Expected timeline")}</label>
        <input
          id="pf-time"
          type="text"
          maxLength="500"
          value={f.timeline}
          onChange={(e) => set("timeline", e.target.value)}
        />
        {err("timeline")}
      </div>
      <div className="pj-field">
        <label htmlFor="pf-msg">{t("Message to the customer")}</label>
        <textarea
          id="pf-msg"
          rows="3"
          maxLength="4000"
          value={f.message}
          onChange={(e) => set("message", e.target.value)}
        />
        {err("message")}
      </div>
      <div className="pj-field">
        <label htmlFor="pf-cond">
          {t("Conditions")} ({t("Optional")})
        </label>
        <textarea
          id="pf-cond"
          rows="2"
          maxLength="2000"
          value={f.conditions}
          onChange={(e) => set("conditions", e.target.value)}
        />
        {err("conditions")}
      </div>
      {errors.form && (
        <p className="pj-error" role="alert">
          {errors.form}
        </p>
      )}
      <button type="submit" className={approved ? "fjd-btn" : "fjd-btn vg-locked"} disabled={!approved || busy}>
        {busy ? t("Please wait…") : t("Send proposal")}
      </button>
    </form>
  );
}
