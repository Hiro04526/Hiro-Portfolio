// All site content lives here. Edit this file to update the portfolio —
// no need to touch the components.

export const site = {
  name: "Andrew Hiro Ishikawa",
  shortName: "Hiro",
  title: "Hiro Ishikawa — Software Developer",
  description:
    "Computer Science graduate of De La Salle University building fast, thoughtful web products. Open to full-time software roles.",
  url: "https://hiro-ishikawa-portfolio.vercel.app",
  resume: "/files/Andrew_Ishikawa_Resume.pdf",
  availability: "Open to full-time software roles",
  headline: ["I build web products that are", "fast to use and fun to look at."],
  intro:
    "BS Computer Science graduate from De La Salle University — Software Technology major, Data Science minor. I like turning rough ideas into polished, working software, from the database to the last pixel. Easy to work with, serious about shipping.",
  socials: {
    github: "https://github.com/Hiro04526",
    linkedin: "https://www.linkedin.com/in/hiro-ishikawa/",
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "", // set in .env.local to show a mailto link
  },
};

export const nav = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Contact", href: "#contact" },
];

export type Project = {
  id: string;
  title: string;
  tagline: string;
  kind: string;
  image: string;
  summary: string;
  highlights: string[];
  stack: string[];
  links: { label: string; href: string }[];
  boss: string; // the "boss fight": the hardest problem in the project
  status?: string;
};

export const projects: Project[] = [
  {
    id: "green-giant-fm",
    title: "Green Giant FM Website",
    tagline: "A modern home for DLSU's student radio station.",
    kind: "Redesign · Full-stack",
    image: "/assets/green-giant.png",
    summary:
      "Redesigned and modernized the web presence of Green Giant FM, the official DLSU student radio station, with a public streaming experience and a custom admin dashboard for the team.",
    highlights: [
      "Public-facing streaming interface integrated with the Spotify API",
      "Secure, custom-built admin dashboard with Google OAuth",
      "Drag-and-drop content management and scheduling",
      "Shared design system with brand tokens and custom animations",
    ],
    stack: ["Next.js", "TypeScript", "Supabase", "Google OAuth", "Spotify API"],
    links: [{ label: "Live site", href: "https://greengiantfm.netlify.app" }],
    boss: "Making Spotify, Google OAuth and drag-and-drop content management feel like one smooth system.",
    status: "In progress",
  },
  {
    id: "ultimate-minecraft-forum",
    title: "Ultimate Minecraft Forum",
    tagline: "A community platform, rebuilt for speed and scale.",
    kind: "Re-engineering · Full-stack",
    image: "/assets/minecraft.png",
    summary:
      "Started as a major academic project. I migrated and re-engineered it from a legacy HTML/JS/MongoDB stack to a modern Next.js app.",
    highlights: [
      "Migrated from HTML/JS/MongoDB to Next.js + TypeScript",
      "Moved data management and auth to Supabase",
      "Focused on user interaction, performance, and scalability",
    ],
    stack: ["Next.js", "TypeScript", "Supabase", "Tailwind CSS"],
    boss: "Moving a legacy MongoDB app to Supabase and a modern stack without breaking what already worked.",
    links: [{ label: "Live site", href: "https://mc-forum.vercel.app/" }],
  },
];

export const skillGroups = [
  {
    label: "Languages",
    items: ["TypeScript", "Java", "Python", "Kotlin", "Dart"],
  },
  {
    label: "Frontend",
    items: ["React", "Next.js", "Tailwind CSS", "Framer Motion", "Flutter"],
  },
  {
    label: "Backend & Data",
    items: ["Node.js", "Supabase", "PostgreSQL", "Data analysis"],
  },
  {
    label: "Tools & Practice",
    items: ["Git & GitHub", "Vercel", "Figma", "UI/UX design", "Software QA"],
  },
];

export const education = {
  school: "De La Salle University, Manila",
  degree: "BS Computer Science",
  detail: "Major in Software Technology · Minor in Data Science · Graduated December 2026",
};

// Rotating "now" line under the hero intro. Edit these freely, they're just text.
export const nowLines = [
  "polishing a Next.js radio station site",
  "designing game systems for fun",
  "sweating the small UI details",
  "looking for my first full-time dev role",
];

// "How I work": short reliability signals shown in About.
export const workStyle = [
  {
    title: "QA instincts",
    body: "I've worked in software QA, so I try to break my own work before anyone else has to.",
  },
  {
    title: "Design brain",
    body: "UX and systems design experience means I think about the person using it, not just the code.",
  },
  {
    title: "Chill, not careless",
    body: "Low-drama collaborator: I communicate early, ask good questions and ship what I say I will.",
  },
];

export const interests = ["Gaming", "Reading", "Startup culture", "Coding for fun"];
