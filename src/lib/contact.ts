export function parseContactEmail(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const email = raw.trim();
  if (!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) || /[\r\n]/.test(raw)) {
    throw new Error('PUBLIC_CONTACT_EMAIL must be a plain, verified mailbox without mailto parameters.');
  }
  return email;
}
