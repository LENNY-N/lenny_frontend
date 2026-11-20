import { useEffect, useRef, useState } from "react";
import { getPostingFee, startPostingFeePayment } from "../api/requests.js";
import { useT } from "../utils/language.js";
import { requestError } from "../utils/requestErrors.js";
export default function PostingFee({ requestId, onPublished, onClose }) {
  const t = useT();
  const [fee, setFee] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const timer = useRef(null);
  function load() {
    return getPostingFee(requestId)
      .then((f) => {
        setFee(f);
        if (f.published) onPublished && onPublished(f);
        return f;
      })
      .catch((e) => setError(requestError(e, t)));
  }
  useEffect(() => {
    load();
    return () => clearTimeout(timer.current);
  }, [requestId]);
  function poll(n = 0) {
    timer.current = setTimeout(async () => {
      const f = await load();
      if (f && !f.published && f.transactionStatus !== "FAILED" && n < 40) poll(n + 1);
      else if (f && !f.published) setWaiting(false);
    }, 3e3);
  }
  async function pay() {
    setBusy(true);
    setError("");
    try {
      const p = await startPostingFeePayment(requestId);
      const next = p.nextAction;
      if (next && next.type === "REDIRECT" && next.url) {
        window.location.assign(next.url);
        return;
      }
      if (next && next.type === "DISPLAY_INSTRUCTIONS") setAction(next.instructions || "");
      setWaiting(true);
      poll();
    } catch (e) {
      setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  const failed = fee && fee.transactionStatus === "FAILED";
  return (
    <>
      <span className="pj-modal__icon">💳</span>
      <h2>{t("Pay the Posting Fee")}</h2>
      {fee ? (
        <p>
          {t(
            "A one-time Posting Fee publishes your job to Approved providers. It is separate from the provider's service price.",
          )}{" "}
          <b>
            {fee.currency} {fee.amount}
          </b>
        </p>
      ) : (
        !error && <p>{t("Loading…")}</p>
      )}
      {action && <p role="status">{action}</p>}
      {waiting && <p role="status">{t("Waiting for the payment to be confirmed…")}</p>}
      {failed && <p className="pj-error">{t("Posting Fee payment failed")}</p>}
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      <div className="pj-modal__actions">
        {fee && !fee.published && (
          <button type="button" className="pj-btn pj-btn--dark" onClick={pay} disabled={busy || waiting}>
            {busy ? t("Please wait…") : failed ? t("Retry payment") : t("Pay Posting Fee")}
          </button>
        )}
        <button type="button" className="pj-btn pj-btn--soft" onClick={onClose}>
          {t("Close")}
        </button>
      </div>
    </>
  );
}
