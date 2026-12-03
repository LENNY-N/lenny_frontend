import { useEffect, useState } from "react";
import { clock } from "../utils/time.js";
// Times of the day, every 15 minutes, as 24-hour values like "14:30".
const SLOTS = [];
for (let h = 0; h < 24; h++) for (const m of ["00", "15", "30", "45"]) SLOTS.push(`${String(h).padStart(2, "0")}:${m}`);
// A time picker that always shows 12-hour times (2:30 PM). The value is "HH:mm" for the backend, or "" when empty.
export function TimeSelect({ id, value, onChange, label, empty }) {
  const v = value ? String(value).slice(0, 5) : "";
  return (
    <select id={id} aria-label={label} value={v} onChange={(e) => onChange(e.target.value)}>
      {empty && <option value="">{empty}</option>}
      {v && !SLOTS.includes(v) && <option value={v}>{clock(v)}</option>}
      {SLOTS.map((s) => (
        <option key={s} value={s}>
          {clock(s)}
        </option>
      ))}
    </select>
  );
}
// A date and a 12-hour time next to each other. The value is "YYYY-MM-DDTHH:mm", or "" until both are chosen.
export function DateTimeField({ id, value, onChange, dateLabel, timeLabel, empty }) {
  const [date, setDate] = useState(value ? value.slice(0, 10) : "");
  const [time, setTime] = useState(value ? value.slice(11, 16) : "");
  // Follows the parent when it sets a new value, for example a default time.
  useEffect(() => {
    if (value) {
      setDate(value.slice(0, 10));
      setTime(value.slice(11, 16));
    }
  }, [value]);
  // Tells the parent only when both parts are there.
  function change(d, tm) {
    setDate(d);
    setTime(tm);
    onChange(d && tm ? `${d}T${tm}` : "");
  }
  return (
    <div className="dt-field">
      <input id={id} type="date" aria-label={dateLabel} value={date} onChange={(e) => change(e.target.value, time)} />
      <TimeSelect label={timeLabel} value={time} empty={empty} onChange={(tm) => change(date, tm)} />
    </div>
  );
}
