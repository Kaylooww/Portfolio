import type { PortfolioData } from './schema';

/**
 * Fallback content — shown when the Gist is not configured, unreachable or invalid, so the site
 * never renders blank. Mirrors the Figma frames. Live/repo URLs are blank on purpose: the Figma
 * link labels were placeholders; the owner fills real URLs through Edit Mode.
 */
export const INITIAL_PORTFOLIO_DATA: PortfolioData = {
  meta: { schemaVersion: 1, lastUpdated: '2026-12-15T00:00:00Z', themeAccent: '#38BDF8' },
  profile: {
    name: 'Kyle Angelo C. Castro',
    handle: '@Kaylooww',
    role: 'BS Information Technology Student · Developer',
    tagline: 'Next stop: my work.',
    bio: 'A five-car express through education, skills, projects, certifications and contact. Board when ready.',
    location: 'Cebu City, Philippines',
    availableForWork: true,
    avatarUrl: '',
    resumeUrl: '',
    socials: [
      { id: 'soc-1', platform: 'Email', url: 'mailto:kyleangelo.castro@cit.edu' },
      { id: 'soc-2', platform: 'GitHub', url: 'https://github.com/Kaylooww' },
      { id: 'soc-3', platform: 'Portfolio', url: 'https://kyleangelocastro.vercel.app' },
    ],
  },
  education: [
    {
      id: 'edu-1',
      degree: 'Bachelor of Science in Information Technology (BSIT)',
      institution: 'Cebu Institute of Technology – University',
      detail: '3rd Year, Section G1',
      coursework: [
        'Object-Oriented Programming',
        'Cisco Routing & Networking (IT227G)',
        'Database Systems (MySQL & Django)',
        'React Web Development (CSIT340)',
        'Human-Computer Interaction',
        'Agile Project Management',
        'Data Analytics (IT365)',
      ],
    },
  ],
  skills: [
    { id: 'cat-1', category: 'Frontend', items: ['React', 'Next.js', 'Tailwind CSS', 'Vite', 'HTML5/CSS3'] },
    {
      id: 'cat-2',
      category: 'Backend & Database',
      items: ['Python', 'Django', 'FastAPI', 'PHP', 'PostgreSQL', 'Supabase', 'MySQL'],
    },
    { id: 'cat-3', category: 'Mobile & Desktop', items: ['Java Swing', 'Android Studio'] },
    {
      id: 'cat-4',
      category: 'DevOps & Workflow',
      items: ['Git', 'GitHub', 'Vercel', 'Render', 'Claude Code CLI', 'Aseprite'],
    },
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'OmniRead',
      description: 'DRM-free ebook bookstore with a persistent cart.',
      imageUrl: '',
      tags: ['Python 3.12', 'Django 6.1', 'PostgreSQL', 'Supabase', 'Render'],
      liveUrl: '',
      repoUrl: '',
      featured: true,
    },
    {
      id: 'proj-2',
      title: 'PinPoint',
      description: 'Local document-based RAG assistant.',
      imageUrl: '',
      tags: ['FastAPI', 'React', 'Vite', 'MinerU'],
      liveUrl: '',
      repoUrl: '',
      featured: true,
    },
    {
      id: 'proj-3',
      title: 'Alloca',
      description: 'Personal budget and expense tracker.',
      imageUrl: '',
      tags: ['Next.js', 'SQLite/Turso', 'Supabase'],
      liveUrl: '',
      repoUrl: '',
      featured: false,
    },
    {
      id: 'proj-4',
      title: 'Rot (BrainRot)',
      description: '2D pixel-art monster-catching RPG with 16×16 Aseprite art.',
      imageUrl: '',
      tags: ['Java Swing', 'Aseprite'],
      liveUrl: '',
      repoUrl: '',
      featured: false,
    },
    {
      id: 'proj-5',
      title: 'Gulayan',
      description: 'B2B agricultural marketplace connecting Cebu farmers and buyers.',
      imageUrl: '',
      tags: ['PHP', 'MySQL'],
      liveUrl: '',
      repoUrl: '',
      featured: false,
    },
    {
      id: 'proj-6',
      title: 'Anysukhi',
      description: 'Small-business product tracking and e-commerce Android prototype.',
      imageUrl: '',
      tags: ['Android'],
      liveUrl: '',
      repoUrl: '',
      featured: false,
    },
  ],
  certifications: [
    {
      id: 'cert-1',
      title: 'Future Forge: The ALMA Hackathon',
      issuer: 'Team Lukydizy — Global Education Center, Lahug, Cebu City',
      date: '2026-10',
      kind: 'award',
      url: '',
    },
    {
      id: 'cert-2',
      title: 'Cisco Networking & Routing Coursework (IT227G)',
      issuer: 'Cebu Institute of Technology – University',
      date: '',
      kind: 'coursework',
      url: '',
    },
  ],
  experience: [],
};
