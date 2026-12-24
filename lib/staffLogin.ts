// Helpers for creating / resetting staff logins.

const LOWER = "abcdefghijkmnpqrstuvwxyz";   // no l, o (look-alikes)
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";   // no I, O
const DIGIT = "23456789";                   // no 0, 1
const ALL = LOWER + UPPER + DIGIT;

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max; // reject values that would bias the result
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}

// Easy-to-read random password that always has a lowercase letter, an uppercase letter and a digit.
export function generatePassword(length = 10): string {
  const n = Math.max(length, 8);
  const chars = [LOWER[randomInt(LOWER.length)], UPPER[randomInt(UPPER.length)], DIGIT[randomInt(DIGIT.length)]];
  while (chars.length < n) chars.push(ALL[randomInt(ALL.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}

// Text the Admin can copy and send to the staff member (WhatsApp, SMS...)
export function loginDetailsText(email: string, password: string, origin: string, name?: string): string {
  return [
    name ? `Hello ${name},` : "",
    "Your CRM login details:",
    `Website: ${origin}`,
    `Username: ${email}`,
    `Password: ${password}`,
    "",
    "Please change your password after signing in (Settings, then Change your password).",
  ].filter((line, i) => !(i === 0 && line === "")).join("\n");
}

export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}
