import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { DAYS, TIMES, SHIFTS, hourOf } from "../data/onboardingProvider.js";
import { useT } from "../utils/language.js";
import { getAvailability, saveAvailability } from "../api/profiles.js";
// Day names in full.
const FULL = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
};
// Short day to the backend day.
const API_DAY = {
  MON: "MONDAY",
  TUE: "TUESDAY",
  WED: "WEDNESDAY",
  THU: "THURSDAY",
  FRI: "FRIDAY",
  SAT: "SATURDAY",
  SUN: "SUNDAY",
};
// Starting state: no day has its own hours.
const NONE = {
  MON: false,
  TUE: false,
  WED: false,
  THU: false,
  FRI: false,
  SAT: false,
  SUN: false,
};
// The days that are on by default (Monday to Friday).
const WEEKDAYS = {
  ...NONE,
  MON: true,
  TUE: true,
  WED: true,
  THU: true,
  FRI: true,
};
// Long day names for the screen.
const LONG = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
};
// Changes 8:00 AM to 08:00:00 for the backend.
const toApiTime = (label) => String(hourOf(label)).padStart(2, "0") + ":00:00";
// Changes 08:00:00 back to 8:00 AM.
const toLabel = (time) => {
  const [h, m] = String(time).split(":").map(Number);
  if (m !== 0) return null;
  const label = `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0")}:00 ${h < 12 ? "AM" : "PM"}`;
  return TIMES.includes(label) ? label : null;
};
// Availability step of provider onboarding: a shift, the days, and optionally different hours for each day.
export default function ProviderOnboardAvailability() {
  const t = useT();
  const navigate = useNavigate();
  const [days, setDays] = useState(WEEKDAYS);
  const [shift, setShift] = useState("standard");
  const [from, setFrom] = useState("08:00 AM");
  const [to, setTo] = useState("05:00 PM");
  const [custom, setCustom] = useState(false);
  const [perDay, setPerDay] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const stored = useRef(null);
  useEffect(() => {
    let alive = true;
    getAvailability()
      .then((a) => {
        stored.current = a;
        if (!alive || !a || !a.available || !a.ranges || a.ranges.length === 0) return;
        const byDay = {};
        let simple = true;
        a.ranges.forEach((r) => {
          const k = DAYS.find((d) => API_DAY[d] === r.dayOfWeek);
          const f = toLabel(r.startTime);
          const e = toLabel(r.endTime);
          if (!k || !f || !e || byDay[k]) simple = false;
          else byDay[k] = { from: f, to: e };
        });
        const keys = Object.keys(byDay);
        if (!simple || keys.length === 0) return;
        const first = byDay[keys[0]];
        const on = { ...NONE };
        keys.forEach((k) => {
          on[k] = true;
        });
        setDays(on);
        setFrom(first.from);
        setTo(first.to);
        const same = keys.every((k) => byDay[k].from === first.from && byDay[k].to === first.to);
        if (same) {
          const hit = SHIFTS.find((x) => x.from === first.from && x.to === first.to);
          setShift(hit ? hit.id : "custom");
          return;
        }
        const full = {};
        DAYS.forEach((d) => {
          full[d] = byDay[d] || { from: first.from, to: first.to };
        });
        setPerDay(full);
        setCustom(true);
        setShift("custom");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // Picks Morning, Afternoon or Evening hours.
  function chooseShift(s) {
    setShift(s.id);
    setFrom(s.from);
    setTo(s.to);
    if (custom) setPerDay(Object.fromEntries(DAYS.map((d) => [d, { from: s.from, to: s.to }])));
  }
  // Turns on different hours for each day, starting from the current hours.
  function toggleCustom() {
    if (!custom) {
      setPerDay(Object.fromEntries(DAYS.map((d) => [d, { from, to }])));
      setCustom(true);
      return;
    }
    const first = DAYS.find((d) => days[d]);
    const h = first ? perDay[first] : { from, to };
    setFrom(h.from);
    setTo(h.to);
    const hit = SHIFTS.find((x) => x.from === h.from && x.to === h.to);
    setShift(hit ? hit.id : "custom");
    setCustom(false);
  }
  // Changes the hours of one day.
  function setDayHours(d, k, v) {
    setShift("custom");
    setPerDay({ ...perDay, [d]: { ...perDay[d], [k]: v } });
  }
  // Changes the hours for all days.
  function changeRange(k, v) {
    const nf = k === "from" ? v : from,
      nt = k === "to" ? v : to;
    setFrom(nf);
    setTo(nt);
    const hit = SHIFTS.find((s) => s.from === nf && s.to === nt);
    setShift(hit ? hit.id : "custom");
  }
  // Goes back to the default hours.
  function reset() {
    setCustom(false);
    setDays(WEEKDAYS);
    chooseShift(SHIFTS[0]);
  }
  const active = DAYS.filter((d) => days[d]);
  // Hours of a day: its own hours or the shared ones.
  const hoursFor = (d) => (custom && perDay[d]) || { from, to };
  // Length of a range in hours.
  const lengthOf = (h) => Math.max(0, hourOf(h.to) - hourOf(h.from));
  const badDays = active.filter((d) => lengthOf(hoursFor(d)) <= 0);
  const preset = SHIFTS.find((s) => s.id === shift);
  const totalHours = custom
    ? active.reduce((sum, d) => sum + lengthOf(hoursFor(d)), 0)
    : (preset ? preset.hours : lengthOf({ from, to })) * active.length;
  const range =
    active.length === 0
      ? "No days active"
      : active.length === 7
        ? "Mon – Sun Active"
        : active.length > 1 && DAYS.indexOf(active[active.length - 1]) - DAYS.indexOf(active[0]) === active.length - 1
          ? `${FULL[active[0]]} – ${FULL[active[active.length - 1]]} Active`
          : active.map((d) => FULL[d]).join(", ") + " Active";
  const label = (t2) => t2.replace(/^0/, "");
  const hoursText = custom ? t("Hours vary by day") : `${label(from)} – ${label(to)}`;
  // Builds the ranges for each active day and saves them. At least one day is needed.
  async function save() {
    setError("");
    setSaving(true);
    try {
      await saveAvailability(
        {
          available: active.length > 0,
          ranges: active.map((d) => ({
            dayOfWeek: API_DAY[d],
            startTime: toApiTime(hoursFor(d).from),
            endTime: toApiTime(hoursFor(d).to),
          })),
        },
        stored.current,
      );
      navigate("/onboarding/provider/done");
    } catch (ex) {
      setError(ex.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="oa">
      <section className="oa-top">
        <div className="oa-top__row">
          <b>
            {t("Step 3 of 4")} <span>{t("· Availability Setup")}</span>
          </b>
          <small>{t("75% Completed")}</small>
        </div>
        <OnbProgress current={3} labels={["Profile", "Verify ID", "Availability", "Complete"]} />
      </section>
      <section className="oa-card">
        <div className="oa-head">
          <div>
            <span className="oa-pill">
              <Icon name="calendarCheck" size={12} />
              {t("CALENDAR DISPATCH CONFIGURATION")}
            </span>
            <h1>{t("Set Your Initial Availability")}</h1>
          </div>
          <button type="button" className="oa-reset" onClick={reset}>
            <Icon name="refresh" size={14} />
            {t("Reset to Default")}
          </button>
        </div>
        <div className="oa-info">
          <span>
            <Icon name="sliders" size={18} />
          </span>
          <div>
            <b>{t("Weekly Regular Dispatch Hours")}</b>
            <p>
              {t(
                "Customers can book you during these hours. You can change them anytime.",
              )}
            </p>
          </div>
          <em>
            <Icon name="clock" size={13} />
            {t("EAT (UTC+03:00)")}
          </em>
        </div>
        <div className="oa-cols" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
          <div className="oa-colL">
            <section className="oa-box">
              <h3>
                <span>
                  <Icon name="calendar" size={17} />
                  {t("Weekly Working Days")}
                </span>
                <em>{active.length} Days Active</em>
              </h3>
              <p>{t("Select the days you are available to receive customer appointments across Addis Ababa.")}</p>
              <div className="oa-days">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={days[d] ? "is-on" : ""}
                    aria-pressed={days[d]}
                    onClick={() => setDays({ ...days, [d]: !days[d] })}
                  >
                    <small>{d}</small>
                    <b>{days[d] ? "On" : "Off"}</b>
                  </button>
                ))}
              </div>
            </section>
            <section className="oa-box">
              <h3>
                <span>
                  <Icon name="clock" size={17} />
                  {t("Daily Working Hours")}
                </span>
                <small>{custom ? t("Presets apply to all days") : t("Applies to selected days")}</small>
              </h3>
              <div className="oa-shifts" role="radiogroup" aria-label={t("Shift")}>
                {SHIFTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={shift === s.id}
                    className={shift === s.id ? "is-on" : ""}
                    onClick={() => chooseShift(s)}
                  >
                    <p>
                      <b>{s.name}</b>
                      <i />
                    </p>
                    <strong>{t(s.label)}</strong>
                    <small>{t(s.note)}</small>
                  </button>
                ))}
              </div>
              {!custom && (
                <div className="oa-custom">
                  <div>
                    <b>{t("Custom Hours Range")}</b>
                    <small>{t("Specify exact starting and ending times")}</small>
                  </div>
                  <select
                    value={from}
                    onChange={(e) => changeRange("from", e.target.value)}
                    aria-label={t("Start time")}
                  >
                    {TIMES.map((t2) => (
                      <option key={t2}>{t2}</option>
                    ))}
                  </select>
                  <span>to</span>
                  <select value={to} onChange={(e) => changeRange("to", e.target.value)} aria-label={t("End time")}>
                    {TIMES.map((t2) => (
                      <option key={t2}>{t2}</option>
                    ))}
                  </select>
                </div>
              )}
              <label className="oa-per-toggle">
                <input type="checkbox" checked={custom} onChange={toggleCustom} />
                <span>
                  <b>{t("Use different hours for each day")}</b>
                  <small>{t("Set start and end times separately for each working day.")}</small>
                </span>
              </label>
              {custom && (
                <div className="oa-per">
                  {active.length === 0 && (
                    <p className="oa-per__none">{t("Turn on a day to set its hours.")}</p>
                  )}
                  {active.map((d) => (
                    <div key={d} className={"oa-per__row" + (badDays.includes(d) ? " is-bad" : "")}>
                      <b>{t(LONG[d])}</b>
                      <select
                        value={hoursFor(d).from}
                        onChange={(e) => setDayHours(d, "from", e.target.value)}
                        aria-label={`${t(LONG[d])}: ${t("Start time")}`}
                      >
                        {TIMES.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      <span>{t("to")}</span>
                      <select
                        value={hoursFor(d).to}
                        onChange={(e) => setDayHours(d, "to", e.target.value)}
                        aria-label={`${t(LONG[d])}: ${t("End time")}`}
                      >
                        {TIMES.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
              {badDays.length > 0 && <p className="op-err">{t("End time must be later than start time.")}</p>}
            </section>
          </div>
        </div>
        {error && (
          <p className="op-alert" role="alert">
            <Icon name="alertTriangle" size={16} />
            {t(error)}
          </p>
        )}
        <div className="oa-sum">
          <div className="oa-sum__items">
            <div>
              <span>
                <Icon name="calendarCheck" size={18} />
              </span>
              <p>
                <b>{range}</b>
                <small>{active.length} Days per week</small>
              </p>
            </div>
            <div>
              <span>
                <Icon name="clock" size={18} />
              </span>
              <p>
                <b>{hoursText}</b>
                <small>
                  {shift === "standard"
                    ? "Standard"
                    : shift === "custom"
                      ? "Custom"
                      : SHIFTS.find((s) => s.id === shift).name.split(" ")[0]}{" "}
                  {totalHours} Hrs / Wk
                </small>
              </p>
            </div>
          </div>
        </div>
        <div className="oa-actions">
          <Link to="/onboarding/provider/verify" className="oa-back">
            <Icon name="arrowLeft" size={14} />
            {t("Back")}
          </Link>
          <button
            type="button"
            className="oa-next"
            disabled={active.length === 0 || badDays.length > 0 || saving}
            onClick={save}
          >
            {t("Save & Continue")}
            <Icon name="arrowRight" size={15} />
          </button>
        </div>
        <p className="oa-foot">
          <Link to="/onboarding/provider/done">
            <Icon name="helpCircle" size={13} />
            {t("Set availability later")}
          </Link>
          <span>
            <Link to="/provider">{t("Save & Exit")}</Link>
          </span>
        </p>
      </section>
    </div>
  );
}
