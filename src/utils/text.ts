export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** For searching: "Pão de açúcar" and "pao de acucar" match each other. */
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Every word of the search is somewhere in the text, in any order, accents aside. */
export function matchesSearch(text: string, search: string): boolean {
  const found = normalize(text);
  return normalize(search)
    .split(/\s+/)
    .every((word) => found.includes(word));
}
