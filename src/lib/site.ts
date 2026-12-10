import { parseContactEmail } from './contact';
export const contactEmail = parseContactEmail(import.meta.env.PUBLIC_CONTACT_EMAIL);
export const previewDrafts = import.meta.env.QEVRION_PREVIEW_DRAFTS === 'true';
export const siteName = 'QEVRION';
