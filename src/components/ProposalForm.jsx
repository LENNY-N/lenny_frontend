import { useState } from "react";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
import {
  submitProposal,
  withdrawProposal,
  getMyProposals,
  rememberProposal,
  forgetProposal,
} from "../api/providerJobs.js";
import useVerification from "../utils/verification.js";
export default function ProposalForm({ requestId, onChange }) {
  const t = useT();
  const [verification] = useVerification();
  const approved = verification === "approved";
  const [sent, setSent] = useState(() => getMyProposals()[requestId] || null);
  const [f, setF] = useState({ price: "", timeline: "", message: "", conditions: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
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
  const err = (k) =>
    errors[k] && (
      <p className="pj-error" role="alert">
        {errors[k]}
      </p>
    );
  if (sent) {
    return (
      <section className="fjd-card pjp-sent">
        <h2 className="fjd-h2">{t("Your proposal")}</h2>
        <p className="pjp-note" role="status">
          {t("Proposal sent")}
        </p>
        <dl className="pjp-sum">
          <div>
            <dt>{t("Your price (ETB)")}</dt>
            <dd>{sent.price}</dd>
          </div>
          <div>
            <dt>{t("Expected timeline")}</dt>
            <dd>{sent.timeline}</dd>
          </div>
        </dl>
        {errors.form && (
          <p className="pj-error" role="alert">
            {errors.form}
          </p>
        )}
        <button type="button" className="pjp-withdraw" onClick={withdraw} disabled={busy}>
          {t("Withdraw proposal")}
        </button>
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
