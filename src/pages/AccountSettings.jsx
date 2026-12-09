import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import useAuth, { logout, deleteAccount } from "../utils/auth.js";
import { getPreferences, savePreferences } from "../api/account.js";
import { getCustomerVerification, getProviderVerification, isSubmitted } from "../api/profiles.js";
import { useOwnPhoto, uploadPhoto, removePhoto, photoError, MAX_PHOTO_BYTES, PHOTO_TYPES } from "../api/photo.js";
import { requestError } from "../utils/requestErrors.js";
import AccountConnections from "../components/AccountConnections.jsx";
import BlockedUsers from "../components/BlockedUsers.jsx";
import ChangePassword from "../components/ChangePassword.jsx";
// Notification switches shown in settings.
const SWITCHES = [
  ["marketplaceNotificationsEnabled", "Job and booking updates", "Proposals, invitations and bookings."],
  ["communicationNotificationsEnabled", "Message updates", "New messages in your conversations."],
  ["supportNotificationsEnabled", "Support updates", "Replies to your support requests."],
];
// Settings page: profile photo, account email or phone, verification status, language, notifications and delete account.
export default function AccountSettings() {
  const t = useT();
  const [, setLang] = useLanguage();
  const nav = useNavigate();
  const [account] = useAuth();
  const isProvider = account && account.role === "provider";
  const [ver, setVer] = useState("");
  useEffect(() => {
    (isProvider ? getProviderVerification : getCustomerVerification)()
      .then((v) => setVer(!v || (v.status === "PENDING" && !isSubmitted(v)) ? "none" : v.status))
      .catch(() => {});
  }, [isProvider]);
  const [prefs, setPrefs] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const photo = useOwnPhoto();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState("");
  // Checks the type and size in the browser first, then uploads the photo.
  async function choosePhoto(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoMsg(t("Use a JPG or PNG photo."));
    if (file.size > MAX_PHOTO_BYTES) return setPhotoMsg(t("Photo is larger than 10 MB."));
    setPhotoBusy(true);
    setPhotoMsg("");
    try {
      await uploadPhoto(file);
      setPhotoMsg(t("Photo saved."));
    } catch (err) {
      setPhotoMsg(photoError(err, t));
    } finally {
      setPhotoBusy(false);
    }
  }
  // Removes the photo.
  async function dropPhoto() {
    setPhotoBusy(true);
    setPhotoMsg("");
    try {
      await removePhoto();
      setPhotoMsg(t("Photo removed."));
    } catch (err) {
      setPhotoMsg(photoError(err, t));
    } finally {
      setPhotoBusy(false);
    }
  }
  useEffect(() => {
    getPreferences()
      .then(setPrefs)
      .catch((e) => setError(requestError(e, t)));
  }, []);
  // Saves the preferences to the backend. The switch goes back if saving fails.
  async function save(next) {
    const before = prefs;
    setPrefs(next);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await savePreferences({
        communicationNotificationsEnabled: next.communicationNotificationsEnabled,
        marketplaceNotificationsEnabled: next.marketplaceNotificationsEnabled,
        supportNotificationsEnabled: next.supportNotificationsEnabled,
        preferredLanguage: next.preferredLanguage,
      });
      setPrefs(saved);
      setLang(saved.preferredLanguage === "AM" ? "am" : "en");
      setNotice(t("Saved."));
    } catch (e) {
      setPrefs(before);
      setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="as">
      <header className="as-head">
        <div>
          <h1>{t("Account Settings")}</h1>
        </div>
      </header>
      <section className="as-card acs-card">
        <h2 className="acs-h">{t("Account")}</h2>
        <div className="acs-row acs-photo">
          <span className="acs-photo__pic">
            {photo ? (
              <img src={photo} alt="" />
            ) : (
              <b>{(account && account.name ? account.name : "?").slice(0, 1).toUpperCase()}</b>
            )}
          </span>
          <div>
            <small>{t("Profile photo")}</small>
            <b>{photoMsg || t("JPG or PNG, up to 10 MB")}</b>
          </div>
          <span className="acs-photo__btns">
            <label className={"acs-btn" + (photoBusy ? " is-busy" : "")}>
              {t(photo ? "Change photo" : "Add photo")}
              <input type="file" accept="image/jpeg,image/png" hidden disabled={photoBusy} onChange={choosePhoto} />
            </label>
            {photo && (
              <button type="button" className="acs-btn acs-btn--red" disabled={photoBusy} onClick={dropPhoto}>
                {t("Remove")}
              </button>
            )}
          </span>
        </div>
        <div className="acs-row">
          <div>
            <small>{t("Email address")}</small>
            <b>{account && (account.email || account.phone)}</b>
          </div>
          <Link to={isProvider ? "/provider/profile" : "/onboarding/customer"} className="acs-btn">
            {t("Edit my profile")}
          </Link>
        </div>
        {ver && (
          <div className="acs-row">
            <div>
              <small>{t("Verification")}</small>
              <b>
                {t(
                  { none: "Not submitted yet", PENDING: "Under review", APPROVED: "Approved", REJECTED: "Rejected" }[
                    ver
                  ] || ver,
                )}
              </b>
            </div>
            {ver !== "APPROVED" && (
              <Link to={isProvider ? "/onboarding/provider/verify" : "/verification"} className="acs-btn">
                {t(ver === "PENDING" ? "View status" : "Verify your account")}
              </Link>
            )}
          </div>
        )}
      </section>
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {prefs && (
        <>
          <section className="as-card acs-card">
            <h2 className="acs-h">{t("Language")}</h2>
            <div className="acs-select">
              <select
                aria-label={t("Language")}
                value={prefs.preferredLanguage}
                disabled={busy}
                onChange={(e) => save({ ...prefs, preferredLanguage: e.target.value })}
              >
                <option value="EN">English</option>
                <option value="AM">አማርኛ</option>
              </select>
            </div>
          </section>
          <section className="as-card acs-card">
            <h2 className="acs-h">{t("Notifications")}</h2>
            {SWITCHES.map(([key, title, sub]) => (
              <label key={key} className="acs-row acs-row--click">
                <div>
                  <b>{t(title)}</b>
                  <small>{t(sub)}</small>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="acs-toggle"
                  checked={prefs[key]}
                  onChange={(e) => save({ ...prefs, [key]: e.target.checked })}
                />
              </label>
            ))}
          </section>
        </>
      )}
      {!prefs && !error && <p>{t("Loading…")}</p>}
      <AccountConnections />
      <BlockedUsers />
      <ChangePassword />
      <section className="as-logout">
        <p>{t("Sign out of LENNY on this device.")}</p>
        <button
          type="button"
          onClick={async () => {
            await logout();
            nav("/login");
          }}
        >
          {t("Log out")}
        </button>
      </section>
      {account && account.role !== "admin" && (
        <section className="as-delete acs-delete">
          <h3>{t("Delete account")}</h3>
          <p>
            {t(
              "This permanently deletes your account. Past bookings and messages stay for the other person without your name. This cannot be undone.",
            )}
          </p>
          {deleteError && (
            <p className="pj-error" role="alert">
              {t(deleteError)}
            </p>
          )}
          {!confirmDelete ? (
            <button type="button" className="as-del" onClick={() => setConfirmDelete(true)}>
              {t("Delete my account")}
            </button>
          ) : (
            <div className="acs-delete__row">
              <button
                type="button"
                className="acs-delete__cancel"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="as-del"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setDeleteError("");
                  const r = await deleteAccount();
                  setBusy(false);
                  if (!r.ok) {
                    setConfirmDelete(false);
                    return setDeleteError(r.error);
                  }
                  nav("/login");
                }}
              >
                {t("Yes, delete it permanently")}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
