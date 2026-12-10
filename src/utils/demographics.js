// Gender values the backend accepts.
export const GENDERS = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "NON_BINARY", label: "Non-binary" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

// The choices shown on the forms for now. The backend accepts all of GENDERS, so a value saved earlier still displays.
export const GENDER_OPTIONS = GENDERS.filter((g) => g.value === "FEMALE" || g.value === "MALE");

// Today as YYYY-MM-DD in the user's own time zone.
export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// The backend needs a real date in the past. Returns an error text, or "" when the date is fine.
export function checkBirthDate(value) {
  if (!value) return "Enter your date of birth.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter a valid date of birth.";
  // Validate a calendar date without shifting local midnight to the previous UTC day.
  const d = new Date(value + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return "Enter a valid date of birth.";
  if (value < "1900-01-01") return "Enter a valid date of birth.";
  if (value >= today()) return "Date of birth must be in the past.";
  return "";
}

// Error text for the gender choice, or "".
export const checkGender = (value) => (GENDERS.some((g) => g.value === value) ? "" : "Choose an option.");

// Both fields for the request body.
export const demographicsBody = (dob, gender) => ({ dateOfBirth: dob, gender });
