// Server-only: reads public/assets/ben_tan_resume.tex and public/assets/projects.json from disk and
// turns them into the data the site renders. Runs on every request in `next dev` and once at build.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { plain } from "./latex.ts";
import { parseResume } from "./resume.ts";
import type {
  About,
  EventLetter,
  Job,
  LetterPhoto,
  Pamphlet,
  PamphletItem,
  Project,
  Resume,
  SiteData,
} from "./types.ts";

const ROOT = process.cwd();
export const PUBLIC_ASSETS_DIR = path.join(ROOT, "public", "assets");
export const RESUME_TEX = path.join(PUBLIC_ASSETS_DIR, "ben_tan_resume.tex");
export const PROJECTS_JSON = path.join(PUBLIC_ASSETS_DIR, "projects.json");
export const ABOUT_JSON = path.join(PUBLIC_ASSETS_DIR, "about.json");
export const EVENTS_DIR = path.join(PUBLIC_ASSETS_DIR, "events");
export const PREVIEW_DIR = path.join(ROOT, "public", "previews");
export const PREVIEW_META = path.join(ROOT, ".cache", "previews.json");

/** Optional per-project overrides and extra projects, keyed by name. */
export type ProjectOverride = {
  name: string;
  url?: string;
  repo?: string;
  /** An http(s) URL, or a file name inside public/assets/. */
  image?: string;
  description?: string;
  stack?: string[];
  tag?: string;
  hidden?: boolean;
};

export type PreviewMeta = Record<string, { title?: string; description?: string }>;

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const normalizeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function loadResume(): Resume {
  return parseResume(readFileSync(RESUME_TEX, "utf8"));
}

export function loadOverrides(): ProjectOverride[] {
  const raw = readJson<{ projects?: ProjectOverride[] } | ProjectOverride[]>(PROJECTS_JSON, []);
  const list = Array.isArray(raw) ? raw : (raw.projects ?? []);
  return list.filter((p) => p && typeof p.name === "string");
}

/** The Home window's About me section, from public/assets/about.json; absent if the file is missing or empty. */
export function loadAbout(): About | undefined {
  const raw = readJson<Partial<About>>(ABOUT_JSON, {});
  const intro = typeof raw.intro === "string" ? raw.intro.trim() : "";
  const skills = (raw.skills ?? []).filter((g) => g && typeof g.label === "string" && g.items?.length);
  const photo = resolveAsset(raw.photo);
  return intro || skills.length || photo ? { photo, intro, skills } : undefined;
}

type RawPhoto = { file?: string; alt?: string; aspect?: string; position?: string };

/**
 * A photo for the page whose files live in `dir`. `file` is relative to that folder and may reach into a sibling
 * event folder (e.g. "../girlfriend/photo.jpeg"), but never outside public/assets/events/. Undefined if missing.
 */
function eventPhoto(dir: string, p: RawPhoto | undefined): LetterPhoto | undefined {
  if (!p?.file) return undefined;
  const file = path.resolve(dir, p.file);
  const rel = path.relative(EVENTS_DIR, file);
  if (rel.startsWith("..") || path.isAbsolute(rel) || !existsSync(file)) return undefined;
  return {
    src: `/assets/events/${rel.split(path.sep).map(encodeURIComponent).join("/")}`,
    alt: p.alt ?? "",
    aspect: p.aspect,
    position: p.position,
  };
}

/**
 * The letter for /<slug>, from public/assets/events/<slug>/letter.json. Photo file names are resolved
 * inside that folder; photos whose file is missing are dropped. Undefined if the letter is missing or empty.
 */
export function loadEventLetter(slug: string): EventLetter | undefined {
  const dir = path.join(EVENTS_DIR, slug);
  const raw = readJson<
    Partial<Omit<EventLetter, "photos" | "proposal">> & {
      photos?: (RawPhoto & { after?: number })[];
      proposal?: RawPhoto & { date?: string; caption?: string };
    }
  >(path.join(dir, "letter.json"), {});
  const paragraphs = (raw.paragraphs ?? []).filter((p) => typeof p === "string" && p.trim());
  if (!paragraphs.length) return undefined;

  const photo = (p: RawPhoto | undefined) => eventPhoto(dir, p);
  const proposal = photo(raw.proposal);

  return {
    title: raw.title ?? "A letter",
    envelope: raw.envelope ?? "",
    date: raw.date ?? "",
    dateNote: raw.dateNote ?? "",
    greeting: raw.greeting ?? "",
    paragraphs,
    closing: raw.closing ?? "",
    signature: raw.signature ?? "",
    photos: (raw.photos ?? []).flatMap((p) => {
      const resolved = photo(p);
      return resolved ? [{ ...resolved, after: p.after ?? 0 }] : [];
    }),
    question: raw.question ?? "",
    noReplies: raw.noReplies?.length ? raw.noReplies : ["No"],
    proposal: proposal && { ...proposal, date: raw.proposal?.date ?? "", caption: raw.proposal?.caption ?? "" },
  };
}

type RawPamphletItem = string | { text?: string; photo?: RawPhoto };

/**
 * The leaflet for /<slug>, from public/assets/events/<slug>/pamphlet.json. Each like or dislike is a string, or
 * `{ text, photo }` to pin a snapshot under it (resolved like a letter's photos). Undefined if missing or empty.
 */
export function loadPamphlet(slug: string): Pamphlet | undefined {
  const dir = path.join(EVENTS_DIR, slug);
  const raw = readJson<{
    title?: string;
    sides?: { name?: string; likes?: RawPamphletItem[]; dislikes?: RawPamphletItem[] }[];
  }>(path.join(dir, "pamphlet.json"), {});

  const items = (list: RawPamphletItem[] = []): PamphletItem[] =>
    list.flatMap((item) => {
      const text = (typeof item === "string" ? item : item?.text)?.trim();
      if (!text) return [];
      const photo = typeof item === "string" ? undefined : eventPhoto(dir, item.photo);
      return [photo ? { text, photo } : { text }];
    });
  const sides = (raw.sides ?? []).flatMap((s) =>
    s?.name ? [{ name: s.name, likes: items(s.likes), dislikes: items(s.dislikes) }] : [],
  );
  return sides.length ? { title: raw.title ?? "Instruction pamphlet", sides } : undefined;
}

/** An http(s) URL as is, or a file name inside public/assets/ as its public path (if the file exists). */
function resolveAsset(ref: string | undefined): string | undefined {
  if (!ref) return undefined;
  if (/^https?:\/\//.test(ref)) return ref;
  const file = path.basename(ref);
  return existsSync(path.join(PUBLIC_ASSETS_DIR, file)) ? `/assets/${file}` : undefined;
}

const DOMAIN_RE = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/;

/** Projects from the resume, merged with public/assets/projects.json (which wins on conflicts). */
export function loadProjects(resume: Resume = loadResume()): Project[] {
  const overrides = loadOverrides();
  const used = new Set<ProjectOverride>();

  const fromResume = resume.sections
    .flatMap((s) => s.entries)
    .filter((e) => e.kind === "project")
    .map((entry): Project => {
      const [namePart, ...stackParts] = plain(entry.title).split(/\s+\|\s+/);
      const paren = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(namePart);
      const name = (paren ? paren[1] : namePart).trim();
      const note = paren?.[2].trim();
      const href = entry.title.find((s) => s.href)?.href;

      const project: Project = {
        slug: slugify(name),
        name,
        tag: note && !DOMAIN_RE.test(note) ? note : undefined,
        url: href ?? (note && DOMAIN_RE.test(note) ? `https://${note}` : undefined),
        stack: stackParts
          .join(", ")
          .split(/\s*,\s*/)
          .filter(Boolean),
        bullets: entry.bullets,
      };

      const key = normalizeName(name);
      const o = overrides.find((p) => {
        const k = normalizeName(p.name);
        return k === key || k.startsWith(key) || key.startsWith(k);
      });
      if (o) {
        used.add(o);
        return applyOverride(project, o);
      }
      return project;
    });

  const extras = overrides
    .filter((o) => !used.has(o))
    .map((o) => applyOverride({ slug: slugify(o.name), name: o.name, stack: [], bullets: [] }, o));

  return [...fromResume, ...extras].filter(
    (p) => !overrides.find((o) => o.hidden && normalizeName(o.name) === normalizeName(p.name)),
  );
}

function applyOverride(p: Project, o: ProjectOverride): Project {
  return {
    ...p,
    url: o.url ?? p.url,
    repo: o.repo ?? p.repo,
    description: o.description ?? p.description,
    stack: o.stack?.length ? o.stack : p.stack,
    tag: o.tag ?? p.tag,
    preview: o.image,
  };
}

function resolvePreview(p: Project): string | undefined {
  const custom = resolveAsset(p.preview);
  if (custom) return custom;
  const candidates = ["png", "jpg", "jpeg", "webp"].map((ext) => `${p.slug}.${ext}`);
  const hit = candidates.find((file) => existsSync(path.join(PREVIEW_DIR, file)));
  return hit ? `/previews/${hit}` : undefined;
}

function currentJob(resume: Resume): Job | undefined {
  const section = resume.sections.find((s) => /experience|employment|work/i.test(s.title) && !/project/i.test(s.title));
  const e = section?.entries.find((x) => x.kind === "subheading");
  if (!e) return undefined;
  return { role: plain(e.title), company: plain(e.subtitle), dates: plain(e.date), location: plain(e.location) };
}

export function loadSiteData(): SiteData {
  const resume = loadResume();
  const meta = readJson<PreviewMeta>(PREVIEW_META, {});
  const projects = loadProjects(resume).map((p) => ({
    ...p,
    description: p.description ?? meta[p.slug]?.description,
    preview: resolvePreview(p),
  }));
  const current = currentJob(resume);
  return {
    resume,
    projects,
    current,
    about: loadAbout(),
    headline: current ? `${current.role} at ${current.company}` : "Software Engineer",
  };
}
