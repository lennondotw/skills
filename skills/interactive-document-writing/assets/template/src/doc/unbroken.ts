/**
 * Splits text so that every odd part must stay on one line: a hyphenated name (queue-worker,
 * gpt-4-mini) or a numeric range with its unit (2.2–2.4 s). Browsers break a line at both dashes.
 * Ranges use an en dash, so dates such as 2026-01-31 are left alone.
 */
export function splitUnbroken(text: string): string[] {
  return text.split(
    /((?<![\w-])[A-Za-z]\w{0,20}(?:-\w{1,20}){1,3}(?![\w-])|\d[\d.,]*–\d[\d.,]*(?: ?[A-Za-z%]{1,6}\b)?)/,
  );
}
