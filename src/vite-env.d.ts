/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public: GitHub username that owns the portfolio Gist. */
  readonly VITE_GIST_USERNAME?: string;
  /** Public: Gist id holding portfolio.json. Blank = use fallback data. */
  readonly VITE_GIST_ID?: string;
  /** Public: "owner/name" of the private repo that collects peer reviews. Blank = reviews closed. */
  readonly VITE_REVIEWS_REPO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
