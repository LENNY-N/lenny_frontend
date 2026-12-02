import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT } from "../utils/language.js";
import { getAvailability, saveAvailability } from "../api/profiles.js";
import "./WeeklyAvailability.css";
// Days in the same format as the backend.
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
// Day names for the screen.
const NAMES = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};
// Times in the dropdown (every 30 minutes).
const TIMES = [];
for (let h = 5; h <= 22; h++) for (const m of ["00", "30"]) TIMES.push(`${String(h).padStart(2, "0")}:${m}`);
// Cuts 08:00:00 to 08:00.
const hm = (s) => String(s).slice(0, 5);
// Turns a time into minutes so two times can be compared.
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
// Shows a time like 8:00 AM.
const fmt = (t) => {
  const h = Number(t.slice(0, 2));
  return `${h % 12 || 12}:${t.slice(3, 5)} ${h >= 12 ? "PM" : "AM"}`;
};
let nextId = 1;
// A week with no time ranges.
const emptyWeek = () => Object.fromEntries(DAYS.map((d) => [d, []]));
// Each range needs an end after the start, and ranges of one day must not overlap.
function validate(week) {
  for (const d of DAYS) {
    const rs = [...week[d]].sort((a, b) => mins(a.start) - mins(b.start));
    for (let i = 0; i < rs.length; i++) {
      if (mins(rs[i].end) <= mins(rs[i].start)) return `${NAMES[d]}: the end time must be after the start time.`;
      if (i > 0 && mins(rs[i].start) < mins(rs[i - 1].end)) return `${NAMES[d]}: time ranges must not overlap.`;
    }
  }
  return "";
}
// Weekly availability page. A day can have more than one time range.
export default function ManageAvailability() {
  const t = useT();
  const [loaded, setLoaded] = useState(false);
  const [available, setAvailable] = useState(true);
  const [week, setWeek] = useState(emptyWeek);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const stored = useRef(null);
  useEffect(() => {
    let alive = true;
    getAvailability()
      .then((a) => {
        if (!alive) return;
        stored.current = a;
        const w = emptyWeek();
        (a.ranges || []).forEach((r) => {
          if (w[r.dayOfWeek])
            w[r.dayOfWeek].push({
              id: nextId++,
              start: hm(r.startTime),
              end: hm(r.endTime),
            });
        });
        setWeek(w);
        setAvailable((a.ranges || []).length > 0 ? Boolean(a.available) : true);
        setLoaded(true);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e.message);
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  // Runs a change and hides the old saved message.
  const touch = (fn) => {
    setSaved(false);
    setError("");
    fn();
  };
  // Turns a day on or off.
  const toggleDay = (d) =>
    touch(() =>
      setWeek({
        ...week,
        [d]: week[d].length ? [] : [{ id: nextId++, start: "08:30", end: "17:00" }],
      }),
    );
  // Adds a time range to a day.
  const addRange = (d) => {
    const last = week[d][week[d].length - 1];
    const start = last ? last.end : "08:30";
    const end = mins(start) + 120 <= 22 * 60 + 30 ? TIMES[TIMES.indexOf(start) + 4] || "22:30" : "22:30";
    touch(() => setWeek({ ...week, [d]: [...week[d], { id: nextId++, start, end }] }));
  };
  // Changes the start or the end of a range.
  const setRange = (d, id, k, v) =>
    touch(() =>
      setWeek({
        ...week,
        [d]: week[d].map((r) => (r.id === id ? { ...r, [k]: v } : r)),
      }),
    );
  // Copies Monday's hours to every other day that is turned on.
  const copyMonday = () =>
    touch(() => {
      const next = { ...week };
      DAYS.forEach((d) => {
        if (d !== "MONDAY" && week[d].length) next[d] = week.MONDAY.map((r) => ({ ...r, id: nextId++ }));
      });
      setWeek(next);
    });
  // Removes a range.
  const delRange = (d, id) => touch(() => setWeek({ ...week, [d]: week[d].filter((r) => r.id !== id) }));
  // Validates and saves the week.
  async function save() {
    const bad = validate(week);
    if (bad) return setError(bad);
    setSaving(true);
    setError("");
    try {
      const body = {
        available,
        ranges: DAYS.flatMap((d) =>
          week[d].map((r) => ({
            dayOfWeek: d,
            startTime: r.start + ":00",
            endTime: r.end + ":00",
          })),
        ),
      };
      const result = await saveAvailability(body, stored.current);
      stored.current = result && result.ranges ? result : body;
      setSaved(true);
    } catch (ex) {
      setError(ex.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="av">
      <nav className="av-crumbs">
        <Link to="/provider/profile">{t("My Profile")}</Link> <Icon name="chevronRight" size={11} />{" "}
        <b>{t("Availability")}</b>
      </nav>
      <header className="av-head">
        <div>
          <h1>
            {t("Manage Availability")}{" "}
            <span className="av-city">
              <i />
              {t("Addis Ababa")}
            </span>
          </h1>
          <p>{t("Set your weekly working hours. Times are Addis Ababa local time (UTC+03:00).")}</p>
        </div>
      </header>
      {!loaded ? (
        <p className="wk-none">{t("Loading…")}</p>
      ) : (
        <div className="wk">
          <div className="wk-master">
            <div>
              <b>{t("Available for bookings")}</b>
              <small>{t("Turn this off to pause all bookings without losing your weekly hours.")}</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={available}
              aria-label={t("Available for bookings")}
              className="wk-switch"
              onClick={() => touch(() => setAvailable(!available))}
            />
          </div>
          {DAYS.map((d) => (
            <section key={d} className={"wk-day" + (week[d].length ? "" : " wk-day--off")}>
              <div className="wk-day__name">
                <button
                  type="button"
                  role="switch"
                  aria-checked={week[d].length > 0}
                  aria-label={t(NAMES[d])}
                  className="wk-switch"
                  onClick={() => toggleDay(d)}
                />
                {t(NAMES[d])}
              </div>
              <div className="wk-ranges">
                {week[d].length === 0 && <p className="wk-none">{t("Not working")}</p>}
                {week[d].map((r) => (
                  <div key={r.id} className="wk-range">
                    <select
                      value={r.start}
                      aria-label={t("Start time")}
                      onChange={(e) => setRange(d, r.id, "start", e.target.value)}
                    >
                      {TIMES.includes(r.start) ? null : <option value={r.start}>{fmt(r.start)}</option>}
                      {TIMES.map((x) => (
                        <option key={x} value={x}>
                          {fmt(x)}
                        </option>
                      ))}
                    </select>
                    <span>{t("to")}</span>
                    <select
                      value={r.end}
                      aria-label={t("End time")}
                      onChange={(e) => setRange(d, r.id, "end", e.target.value)}
                    >
                      {TIMES.includes(r.end) ? null : <option value={r.end}>{fmt(r.end)}</option>}
                      {TIMES.map((x) => (
                        <option key={x} value={x}>
                          {fmt(x)}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="wk-del rm-red" onClick={() => delRange(d, r.id)}>
                      {t("Remove")}
                    </button>
                  </div>
                ))}
                {week[d].length > 0 && (
                  <button type="button" className="wk-add" onClick={() => addRange(d)} disabled={week[d].length >= 10}>
                    + {t("Add time range")}
                  </button>
                )}
                {d === "MONDAY" && week.MONDAY.length > 0 && (
                  <button type="button" className="wk-add wk-copy" onClick={copyMonday}>
                    {t("Copy to all days")}
                  </button>
                )}
              </div>
            </section>
          ))}
          {error && (
            <p className="wk-err" role="alert">
              {t(error)}
            </p>
          )}
          <div className="wk-actions">
            <button type="button" className="av-add" onClick={save} disabled={saving}>
              {t("Save availability")}
            </button>
            {saved && <span className="wk-saved">{t("Saved")}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
