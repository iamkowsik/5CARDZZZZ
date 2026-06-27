export const canonicalNamesMap = {
  "aakash": "Akash",
  "akash": "Akash",
  "kowsik": "Kowsik",
  "kowshik": "Kowsik",
  "monish": "Monish",
  "moni": "Monish",
  "prabhu": "Prabhu",
  "prabu": "Prabhu",
  "saravanan": "Saravanan",
  "saro": "Saravanan"
};

export const normalizePlayerName = (name) => {
  if (!name) return "";
  const key = name.trim().toLowerCase();
  if (canonicalNamesMap[key]) {
    return canonicalNamesMap[key];
  }
  return name.trim().charAt(0).toUpperCase() + name.trim().slice(1);
};
