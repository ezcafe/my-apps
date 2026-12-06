const PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

/** Browser vendors control the Apple and Windows regional push hostnames. */
const REGIONAL_PUSH_HOST = /^[a-z0-9-]+\.(?:push\.apple\.com|notify\.windows\.com)$/;

export function isLoanPushEndpointAllowed(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      (PUSH_HOSTS.has(url.hostname) || REGIONAL_PUSH_HOST.test(url.hostname));
  } catch {
    return false;
  }
}
