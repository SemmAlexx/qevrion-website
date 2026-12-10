/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_CONTACT_EMAIL?: string;
  readonly QEVRION_PREVIEW_DRAFTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
