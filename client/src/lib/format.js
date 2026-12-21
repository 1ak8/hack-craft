export const inr = (n) =>
  "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");

export const inrShort = (n) => {
  const v = Number(n) || 0;
  if (v >= 100000) return "₹" + (v / 100000).toFixed(v % 100000 === 0 ? 0 : 1) + "L";
  if (v >= 1000) return "₹" + (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + "k";
  return "₹" + Math.round(v);
};

export const groupTreatments = (treatments) => {
  const groups = {};
  for (const t of treatments) {
    groups[t.group] = groups[t.group] || [];
    groups[t.group].push(t);
  }
  return groups;
};
