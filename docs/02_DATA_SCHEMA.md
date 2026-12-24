# 02 — Data schema (`portfolio.json`)

The spec's schema merged with the Figma content model. Every UI section renders strictly from
this document. Phase 1 encodes it as a zod schema in `src/data/schema.ts`; the TS types are
`z.infer`-ed from it (one source of truth).

## Rules

- `meta.schemaVersion` is bumped on breaking changes; `storageService` migrates older versions.
- Every list item has a stable string `id` (`proj-…`, `cat-…`). Reorder changes array order, never ids.
- URLs are validated as `http(s):`, `mailto:` or a same-site path like `/assets/profile.webp` (not `//host`) — no `javascript:` (XSS guard, docs/04).
- `profile.avatarUrl` is the owner's photo, shown on the hero profile card and in Cars 01 and 06.
- `profile.resumeUrl` opens from the hero's "Résumé" button and Car 01's "View résumé" (blank hides both). To update it, replace the PDF in `public/assets/`.
- `profile.about` (Car 01 text; a blank line starts a new paragraph) and `education[].period` (e.g. `2022 – 2024`) default to `""`, so older files still validate — no version bump.
- Optional sections (`experience`) render nothing when empty; cars that would be empty are hidden from the dock.
- `meta.lastUpdated` is set by `publish()`, not by the editor UI.
- `projects[].category` and `certifications[].tags` were added in Phase 2 with defaults (`""`, `[]`), so older files still validate — no version bump.

## Shape

```json
{
  "meta": { "schemaVersion": 1, "lastUpdated": "2026-12-15T00:00:00Z", "themeAccent": "#38BDF8" },
  "profile": {
    "name": "Kyle Angelo C. Castro",
    "handle": "@Kaylooww",
    "role": "BS Information Technology Student · Developer",
    "tagline": "Next stop: my work.",
    "bio": "A seven-car express through my story, education, skills, projects, certifications, contact and peer reviews. Board when ready.",
    "about": "I’m a 3rd-year BS Information Technology student…",
    "location": "Cebu City, Philippines",
    "availableForWork": true,
    "avatarUrl": "/assets/profile.webp",
    "resumeUrl": "/assets/Kyle-Angelo-Castro-Resume.pdf",
    "socials": [
      { "id": "soc-1", "platform": "Email", "url": "mailto:kaylocastro1@gmail.com" },
      { "id": "soc-2", "platform": "GitHub", "url": "https://github.com/Kaylooww" },
      { "id": "soc-3", "platform": "LinkedIn", "url": "https://www.linkedin.com/in/kyle-angelo-castro-59a74b430/" }
    ]
  },
  "education": [
    {
      "id": "edu-1",
      "period": "2024 – Present",
      "degree": "Bachelor of Science in Information Technology",
      "institution": "Cebu Institute of Technology – University",
      "detail": "3rd Year, Section G1",
      "coursework": []
    }
  ],
  "skills": [
    { "id": "cat-5", "category": "Languages", "items": ["C", "C++", "Java"] },
    { "id": "cat-1", "category": "Frontend", "items": ["React", "Next.js", "Tailwind CSS", "Vite", "HTML5", "CSS3", "JavaScript"] },
    { "id": "cat-2", "category": "Backend & Database", "items": ["Python", "Django", "FastAPI", "PHP", "PostgreSQL", "Supabase", "MySQL"] },
    { "id": "cat-3", "category": "Mobile & Desktop", "items": ["Java Swing", "Android Studio"] },
    { "id": "cat-6", "category": "Game Development", "items": ["Unity", "Godot"] },
    { "id": "cat-4", "category": "DevOps & Workflow", "items": ["Git", "GitHub", "Vercel", "Render", "Claude Code CLI", "Aseprite"] }
  ],
  "projects": [
    {
      "id": "proj-1",
      "title": "PinPoint",
      "category": "ALMA Hackathon",
      "year": "2026",
      "description": "Ask your documents anything and see exactly where the answer came from.",
      "imageUrl": "",
      "tags": ["React 19", "TypeScript", "Vite", "FastAPI", "MinerU"],
      "liveUrl": "",
      "repoUrl": "https://github.com/Kaylooww/PinPoint",
      "featured": true,
      "role": "Team lead: coordinated the four-hour sprint…",
      "details": "One plain-language question searches a whole workspace of files…",
      "highlights": ["Built for the ALMA Future Forge hackathon with a team of four"],
      "links": [{ "id": "lnk-1", "label": "Demo video", "url": "https://…" }]
    }
  ],
  "certifications": [
    {
      "id": "cert-16",
      "title": "Philippine Startup Challenge XI",
      "issuer": "DICT ICT Industry Development Bureau · Cebu City, PH · Region VII",
      "date": "2026-10",
      "startDate": "2026-09",
      "kind": "competition",
      "group": "Hackathons & Competition",
      "tags": ["Top 25 of 243", "Team Sidlak"],
      "url": "",
      "highlights": ["Selected among the Top 25 finalists out of 243 pitch ideas."],
      "imageUrl": "",
      "pdfUrl": ""
    }
  ],
  "experience": []
}
```

The full default project list (2026: A.I.M.S, Memoria, OmniRead, WhAtEvErTsIs, Structura, PinPoint, Rot, Alloca; 2025: Akhai)
lives in `src/data/defaultData.ts`, written from each GitHub repo's README (Akhai has none: from its code). Structura's repo is
private, so it shows no GitHub link; add `repoUrl` once the repo is public. Live sites: `alloca-v2.vercel.app` and
`structura-lukydizy.vercel.app/sign-in` (the repo homepage settings still point at old, deleted deployments). Screenshots live in `public/assets/projects/` (≤960 px WebP) and show in the Details view.

## Section → car mapping

| JSON key | Car | Notes |
|---|---|---|
| `profile.about`, photo, role, location | 01 | About Me |
| `education` | 02 | timeline in array order (newest first); `coursework` → tag pills, currently empty by owner request |
| `skills` | 03 | category → row of logo buttons that expand to the name (logos: `src/components/ui/brandLogos.ts`; no logo → first two letters) |
| `projects` | 04 | grouped under `year` headings, latest first (blank → "Other"), in data order inside a year; 3-column grid; `featured` gets the cyan highlight border; `category` is the card's corner label; Live/GitHub links render only when the URL is set; **Details →** shows `role` (what the owner did; two lines on the card, all of it when expanded) and opens an in-card view with `details`, `highlights`, tags and every link (`liveUrl`, `repoUrl`, then `links`). `year`, `role` and the three detail fields default to empty, so older data still loads |
| `certifications` | 05 | grouped under `group` headings (in the order groups first appear; blank → "Other"), newest first inside each group (undated last); `kind` ∈ award · hackathon · competition · certification · coursework, emerald label for the first three. Groups collapse/expand; all start collapsed. `imageUrl` is the preview on the card and `pdfUrl` the file it opens (both in `public/assets/certificates/`); a preview image is used because the CSP blocks embedded PDFs. `startDate` turns the date into a range; cards show only the first `highlights` entry (else `issuer`), and "View details" shows everything. `group`, `startDate`, `imageUrl`, `pdfUrl` default to `""` and `highlights` to `[]`, no version bump. |
| `profile.socials` + `profile.location` | 06 | quick-copy tiles below the "Page the conductor" form; `platform` picks the icon (Email, GitHub, LinkedIn; others show none) (messages are not in this file: `src/data/message.js`, docs/09) |
| *(not in this file)* | 07 | peer reviews live as issues in a private GitHub repo; schema in `src/data/review.js`, setup in docs/09 |
| `experience` | (spec only) | rendered under Car 05 if non-empty; no Figma frame yet |
| `profile.name/handle/tagline/bio` | hero | top nav + headline |
