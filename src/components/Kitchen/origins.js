// components/Kitchen/origins.js — where kitchen food comes from
export const ORIGINS = [
  { value: "bought", label: "Bought", from: "Supplier" },
  { value: "farm", label: "School farm", from: "From (dairy, garden…)" },
  { value: "government", label: "Government", from: "Agency or programme" },
  { value: "donation", label: "Donation", from: "Donor" },
];

export const originOf = (value) => ORIGINS.find((o) => o.value === value) || ORIGINS[0];
