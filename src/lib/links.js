// A link in server-written text is only made clickable when it points at this site. Notifications can contain words other people
// typed (a group name, a person's name), and a pasted address there must never become a clickable link to somewhere else.
export function sameSite(href, origin = typeof location === 'undefined' ? '' : location.origin) {
  try { return new URL(href).origin === origin; } catch { return false; }
}
