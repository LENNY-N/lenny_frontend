import { useEffect, useRef, useState } from "react";
import { getPostingFee, startPostingFeePayment } from "../api/requests.js";
import { useT } from "../utils/language.js";
import { FEE_FAILURE, requestError } from "../utils/requestErrors.js";
import { safeHttpUrl } from "../utils/urls.js";
// CBE account that receives the fee. It is set in .env.local until the backend sends it.
const RECEIVER_ACCOUNT = import.meta.env.VITE_CBE_RECEIVER_ACCOUNT || "";
// Name on that account.
const RECEIVER_NAME = import.meta.env.VITE_CBE_RECEIVER_NAME || "";
// CBE account numbers have 13 digits.
const ACCOUNT_RE = /^[0-9]{13}$/;
// The transfer reference starts with FT and then letters and numbers.
const REF_RE = /^FT[A-Z0-9]{8,30}$/;
// Popup where the customer pays the posting fee for a job. The job is published after the backend confirms the payment.
export default function PostingFee({ requestId, onPublished, onClose }) {
  const t = useT();
  const [fee, setFee] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [bank, setBank] = useState(false);
  const [account, setAccount] = useState("");
  const [reference, setReference] = useState("");
  const [fieldError, setFieldError] = useState("");
  const timer = useRef(null);
  const polling = useRef(false);
  // Gets the fee and its status. If it is already paid the job is published.
  function load() {
    return getPostingFee(requestId)
      .then((f) => {
        setError("");
        setFee(f);
        if (f.published) onPublished && onPublished(f);
        return f;
      })
      .catch((e) => setError(requestError(e, t)));
  }
  // Asks the backend again every few seconds while the payment is pending. It slows down after 40 tries and stops after 100.
  function poll(n = 0) {
    polling.current = true;
    timer.current = setTimeout(
      async () => {
        const f = await load();
        if (f && !f.published && f.transactionStatus === "PENDING" && n < 100) poll(n + 1);
        else {
          polling.current = false;
          if (f && !f.published) setWaiting(false);
        }
      },
      n < 40 ? 3e3 : 15e3,
    );
  }
  useEffect(() => {
    load().then((f) => {
      if (f && !f.published && f.transactionStatus === "PENDING") {
        setWaiting(true);
        setBank(true);
        poll();
      }
    });
    return () => clearTimeout(timer.current);
  }, [requestId]);
  // Reads what the backend wants next: redirect, show instructions, or just wait.
  function handle(p) {
    const next = p.nextAction;
    if (next && next.type === "REDIRECT" && next.url) {
      const target = safeHttpUrl(next.url);
      if (!target || !target.startsWith("https://")) throw new Error(t("The payment link is unavailable. Your job is still saved."));
      window.location.assign(target);
      return;
    }
    if (next && next.type === "DISPLAY_INSTRUCTIONS") setAction(next.instructions || "");
    setWaiting(true);
    if (!polling.current) poll();
  }
  // Starts the payment. If the backend wants bank details, the form opens.
  async function pay() {
    setBusy(true);
    setError("");
    try {
      handle(await startPostingFeePayment(requestId));
    } catch (e) {
      if (e && e.code === "INVALID_CBE_PAYMENT_DETAILS") setBank(true);
      else setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  // Checks the account number and the reference on the screen first, then sends them. The reference is made uppercase.
  async function submitBank(e) {
    e.preventDefault();
    setError("");
    const acc = account.trim();
    const ref = reference.trim().toUpperCase();
    if (!ACCOUNT_RE.test(acc)) return setFieldError(t("Enter your 13-digit CBE account number."));
    if (!REF_RE.test(ref))
      return setFieldError(t("Enter the FT reference, e.g. FT26012ABCDE."));
    setFieldError("");
    setBusy(true);
    try {
      handle(await startPostingFeePayment(requestId, { bankAccount: acc, transactionReference: ref }));
    } catch (er) {
      setError(requestError(er, t));
    } finally {
      setBusy(false);
    }
  }
  // True when the backend could not match the transfer.
  const failed = fee && fee.transactionStatus === "FAILED";
  const failText = failed && fee.failureCode && FEE_FAILURE[fee.failureCode];
  return (
    <>
      <span className="pj-modal__icon">💳</span>
      <h2>{t("Pay the Posting Fee")}</h2>
      {fee ? (
        <p>
          {t(
            "A one-time fee publishes your job to Approved providers.",
          )}{" "}
          <b>
            {fee.currency} {fee.amount}
          </b>
        </p>
      ) : (
        !error && <p>{t("Loading…")}</p>
      )}
      {bank && fee && !fee.published && (
        <form className="pf-bank" onSubmit={submitBank} noValidate>
          <p>
            {t(
              "Pay by CBE transfer, then enter your account number and FT reference.",
            )}
          </p>
          {(RECEIVER_ACCOUNT || RECEIVER_NAME) && (
            <p className="pf-bank__to">
              {t("Pay to")}: <b>{RECEIVER_NAME}</b> {RECEIVER_ACCOUNT && <b>{RECEIVER_ACCOUNT}</b>}
            </p>
          )}
          <label htmlFor="pf-acc">{t("Your CBE account number")}</label>
          <input
            id="pf-acc"
            inputMode="numeric"
            maxLength={13}
            value={account}
            onChange={(e) => setAccount(e.target.value.replace(/\D/g, ""))}
            disabled={waiting || busy}
            autoComplete="off"
          />
          <label htmlFor="pf-ref">{t("FT reference")}</label>
          <input
            id="pf-ref"
            maxLength={32}
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            disabled={waiting || busy}
            autoComplete="off"
          />
          {fieldError && (
            <p className="pj-error" role="alert">
              {fieldError}
            </p>
          )}
          {!waiting && (
            <button type="submit" className="pj-btn pj-btn--dark" disabled={busy}>
              {busy ? t("Please wait…") : failed ? t("Submit again") : t("Submit payment details")}
            </button>
          )}
        </form>
      )}
      {action && <p role="status">{action}</p>}
      {waiting && <p role="status">{t("Waiting for the payment to be confirmed…")}</p>}
      {failed && !waiting && (
        <p className="pj-error" role="alert">
          {failText ? t(failText) : t("Posting Fee payment failed")}
        </p>
      )}
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      <div className="pj-modal__actions">
        {fee && !fee.published && !bank && (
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
