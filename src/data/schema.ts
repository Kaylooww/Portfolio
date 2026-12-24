import { z } from 'zod';

/** Only http(s), mailto and same-site paths ("/assets/…") may become an href/src (XSS guard, docs/04). Empty = not set. */
export function isSafeUrl(value: string): boolean {
  if (value === '' || /^\/(?!\/)/.test(value)) return true; // "/x" is same-origin; "//host" is not
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const safeUrl = z
  .string()
  .trim()
  .refine(isSafeUrl, { message: 'URL must start with https://, http://, mailto: or /' });

const id = z.string().min(1);
const text = z.string().trim();
const tags = z.array(text.min(1));

export const PortfolioSchema = z.object({
  meta: z.object({
    schemaVersion: z.literal(1),
    lastUpdated: z.string(),
    themeAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'themeAccent must be a #RRGGBB colour'),
  }),
  profile: z.object({
    name: text.min(1),
    handle: text,
    role: text,
    tagline: text,
    bio: text, // hero intro
    about: text.default(''), // Car 01
    location: text,
    availableForWork: z.boolean(),
    avatarUrl: safeUrl,
    resumeUrl: safeUrl,
    socials: z.array(z.object({ id, platform: text.min(1), url: safeUrl })),
  }),
  education: z.array(
    z.object({ id, period: text.default(''), degree: text.min(1), institution: text, detail: text, coursework: tags }),
  ),
  skills: z.array(z.object({ id, category: text.min(1), items: tags })),
  projects: z.array(
    z.object({
      id,
      title: text.min(1),
      category: text.default(''), // card corner label, e.g. "Local AI"
      year: text.default(''), // Car 04 heading, e.g. "2026"; '' → "Other"
      description: text,
      imageUrl: safeUrl,
      tags,
      liveUrl: safeUrl,
      repoUrl: safeUrl,
      featured: z.boolean(),
      role: text.default(''), // what the owner did, e.g. "Team lead: …"; first lines on the card, all of it when expanded
      // Expanded view (older data without these still loads).
      details: text.default(''),
      highlights: tags.default([]),
      links: z.array(z.object({ id, label: text.min(1), url: safeUrl.refine((u) => u !== '', 'Link needs a URL') })).default([]),
    }),
  ),
  certifications: z.array(
    z.object({
      id,
      title: text.min(1),
      issuer: text,
      date: text, // "YYYY-MM" or "" when undated
      startDate: text.default(''), // "YYYY-MM", only when it ran over several months
      kind: z.enum(['award', 'hackathon', 'competition', 'certification', 'coursework']),
      group: text.default(''), // Car 05 heading, e.g. "Web Development"; '' → "Other"
      tags: tags.default([]),
      url: safeUrl,
      highlights: tags.default([]),
      imageUrl: safeUrl.default(''), // preview of the certificate
      pdfUrl: safeUrl.default(''),
    }),
  ),
  experience: z
    .array(z.object({ id, role: text.min(1), company: text, period: text, highlights: tags }))
    .default([]),
});

export type PortfolioData = z.infer<typeof PortfolioSchema>;

/** First validation problem as one human-readable line, e.g. "projects.0.liveUrl: URL must start…". */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Unknown validation error';
  return issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message;
}
