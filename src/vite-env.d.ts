/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public: GitHub username that owns the portfolio Gist. */
  readonly VITE_GIST_USERNAME?: string;
  /** Public: Gist id holding portfolio.json. Blank = use fallback data. */
  readonly VITE_GIST_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
