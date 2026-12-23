const HTTPS_URL_PATTERN =
  /^https:\/\/(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*|localhost)(?::\d{1,5})?(?:[/?#][^\\\s]*)?$/;

export function isHttpsUrl(value: string): boolean {
  return HTTPS_URL_PATTERN.test(value);
}

export function extractHttpsHostname(value: string): string | null {
  const match = /^https:\/\/([^/?#:]+)(?::\d{1,5})?(?:[/?#]|$)/i.exec(value);
  return match ? match[1].toLowerCase() : null;
}
