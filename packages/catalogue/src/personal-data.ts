export function normaliseFieldName(field: string): string {
  return field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .toLowerCase()
    .trim();
}

export function detectPersonalData(fields: string[], terms: string[]): string[] {
  return fields.filter((field) => {
    const padded = ` ${normaliseFieldName(field)} `;
    return terms.some((term) => padded.includes(` ${term} `));
  });
}
