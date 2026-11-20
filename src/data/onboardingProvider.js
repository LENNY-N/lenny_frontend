export const categories = [
  "Plumbing Services",
  "Electrical Installation & Repair",
  "Carpentry & Woodwork",
  "Appliance & HVAC Repair",
  "Deep Cleaning & Janitorial",
  "Painting & Finishing",
];

export const basisOptions = ["Per Job", "Per Hour", "Per Visit"];

export const MAX_BIO = 400;

export const advantages = [
  { t: "Approved Badge", d: "Customers across Addis Ababa see that an administrator approved your profile." },
  { t: "Receive Invitations", d: "Only Approved providers can receive direct invitations from customers." },
  { t: "Send Proposals", d: "Only Approved providers can send proposals on open jobs and be booked." },
];
export const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export const TIMES = [
  "06:00 AM",
  "07:00 AM",
  "08:00 AM",
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "01:00 PM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
  "05:00 PM",
  "06:00 PM",
  "07:00 PM",
  "08:00 PM",
];
export const SHIFTS = [
  {
    id: "standard",
    name: "Standard Day",
    from: "08:00 AM",
    to: "05:00 PM",
    label: "8:00 AM – 5:00 PM",
    note: "Full 8 hrs shift + 1 hr lunch",
    hours: 8,
  },
  {
    id: "morning",
    name: "Morning Shift",
    from: "08:00 AM",
    to: "01:00 PM",
    label: "8:00 AM – 1:00 PM",
    note: "5 hrs morning window",
    hours: 5,
  },
  {
    id: "afternoon",
    name: "Afternoon Shift",
    from: "01:00 PM",
    to: "06:00 PM",
    label: "1:00 PM – 6:00 PM",
    note: "5 hrs afternoon window",
    hours: 5,
  },
];

export function hourOf(t) {
  const [hm, ap] = t.split(" ");
  let h = Number(hm.split(":")[0]);
  if (ap === "PM" && h !== 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return h;
}
