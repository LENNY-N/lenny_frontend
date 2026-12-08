// Allowed gender values matching the backend Gender enum.
export const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

// Localized display label for MALE / FEMALE, or empty string when unset.
export function genderLabel(gender, t) {
  if (gender === "MALE") return t("Male");
  if (gender === "FEMALE") return t("Female");
  return "";
}

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function minusYears(now, years) {
  const targetYear = now.getFullYear() - years;
  const month = now.getMonth();
  const maxDay = new Date(targetYear, month + 1, 0).getDate();
  const day = Math.min(now.getDate(), maxDay);
  return new Date(targetYear, month, day);
}

// Latest allowed birth date (18 years ago today) for <input type="date" max=...>.
export function maxDateOfBirth(now = new Date()) {
  return toIsoDate(minusYears(now, 18));
}

// Earliest reasonable birth date (120 years ago today) for <input type="date" min=...>.
export function minDateOfBirth(now = new Date()) {
  return toIsoDate(minusYears(now, 120));
}

// Validates an ISO YYYY-MM-DD date of birth (required, past, age >= 18, age <= 120).
// Returns an English translation key on error, or "" when valid.
export function validateDateOfBirth(value, now = new Date()) {
  const raw = String(value || "").trim();
  if (!raw) return "Enter your date of birth.";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return "Enter a valid date of birth.";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return "Enter a valid date of birth.";
  }
  const today = toIsoDate(now);
  if (raw >= today) return "Date of birth must be in the past.";
  if (raw > maxDateOfBirth(now)) return "You must be at least 18 years old.";
  if (raw < minDateOfBirth(now)) return "Enter a valid date of birth.";
  return "";
}

// Validates gender (strictly MALE or FEMALE).
export function validateGender(value) {
  return value === "MALE" || value === "FEMALE" ? "" : "Select your gender.";
}
