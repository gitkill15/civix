import { seededShuffle } from './quizEngine';

export interface ConstitutionArticle {
  id: string;
  articleCode: string;
  title: string;
  partId: string;
  partTitle: string;
  partOverview?: string;
  substance: string;
  amendments?: string;
  notes?: string;
}

export interface ConstitutionPart {
  id: string;
  title: string;
  overview?: string;
  articleCount: number;
}

export interface KeyAmendmentRow {
  amendment: string;
  year: string;
  summary: string;
}

export interface ConstitutionHandbook {
  introNotes: string[];
  parts: ConstitutionPart[];
  articles: ConstitutionArticle[];
  keyAmendments: KeyAmendmentRow[];
}

function cleanInlineSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function extractArticleFields(bodyText: string): {
  substance: string;
  amendments?: string;
  notes?: string;
} {
  let remaining = bodyText.trim();
  let notes: string | undefined;
  let amendments: string | undefined;

  const notesMatch = remaining.match(/\s*\*Notes:\*\s*([\s\S]+)$/);
  if (notesMatch && typeof notesMatch.index === 'number') {
    notes = cleanInlineSpaces(notesMatch[1]);
    remaining = remaining.slice(0, notesMatch.index).trim();
  }

  const amendMatch = remaining.match(/\s*\*Amendments:\*\s*([\s\S]+)$/);
  if (amendMatch && typeof amendMatch.index === 'number') {
    amendments = cleanInlineSpaces(amendMatch[1]);
    remaining = remaining.slice(0, amendMatch.index).trim();
  }

  return {
    substance: cleanInlineSpaces(remaining),
    amendments,
    notes,
  };
}

export function parseConstitutionMarkdown(markdown: string): ConstitutionHandbook {
  const lines = markdown.split(/\r?\n/);

  const introNotes: string[] = [];
  const parts: ConstitutionPart[] = [];
  const articles: ConstitutionArticle[] = [];
  const keyAmendments: KeyAmendmentRow[] = [];

  let mode: 'preamble' | 'intro' | 'part' | 'amendments_table' = 'preamble';
  let currentPart: ConstitutionPart | null = null;
  let currentPartOverviewLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('## ')) {
      const heading = line.slice(3).trim();

      if (currentPart && currentPartOverviewLines.length > 0) {
        currentPart.overview = cleanInlineSpaces(currentPartOverviewLines.join(' '));
        currentPartOverviewLines = [];
      }

      if (heading.toLowerCase() === 'how to read this') {
        mode = 'intro';
        continue;
      }

      if (heading.toLowerCase().includes('key amendments')) {
        mode = 'amendments_table';
        continue;
      }

      mode = 'part';
      const partId = `part_${parts.length + 1}`;
      currentPart = {
        id: partId,
        title: heading,
        articleCount: 0,
      };
      parts.push(currentPart);
      continue;
    }

    if (line.startsWith('# ') || line.startsWith('*What each article says')) {
      continue;
    }

    if (mode === 'intro') {
      introNotes.push(line);
      continue;
    }

    if (mode === 'amendments_table') {
      if (line.startsWith('|') && !line.startsWith('| Amendment') && !line.startsWith('| ---')) {
        const cols = line
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean);
        if (cols.length >= 3) {
          keyAmendments.push({
            amendment: cols[0],
            year: cols[1],
            summary: cols.slice(2).join(' | '),
          });
        }
      }
      continue;
    }

    if (mode === 'part' && currentPart) {
      const artMatch = line.match(/^\*\*(Art\.\s+[^—]+?)\s*—\s*([^*]+?)\*\*\s*([\s\S]*)$/);
      if (artMatch) {
        if (currentPartOverviewLines.length > 0 && !currentPart.overview) {
          currentPart.overview = cleanInlineSpaces(currentPartOverviewLines.join(' '));
          currentPartOverviewLines = [];
        }

        const articleCode = cleanInlineSpaces(artMatch[1]);
        const rawTitle = cleanInlineSpaces(artMatch[2]).replace(/\.+$/, '');
        const bodyText = artMatch[3] || '';
        const { substance, amendments, notes } = extractArticleFields(bodyText);

        currentPart.articleCount += 1;
        articles.push({
          id: articleCode.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          articleCode,
          title: rawTitle,
          partId: currentPart.id,
          partTitle: currentPart.title,
          partOverview: currentPart.overview,
          substance: substance || rawTitle,
          amendments,
          notes,
        });
      } else if (articles.length === 0 || currentPart.articleCount === 0) {
        currentPartOverviewLines.push(line);
      }
    }
  }

  return {
    introNotes,
    parts,
    articles,
    keyAmendments,
  };
}

let cachedHandbookPromise: Promise<ConstitutionHandbook> | null = null;

export async function loadConstitutionHandbook(): Promise<ConstitutionHandbook> {
  if (!cachedHandbookPromise) {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    cachedHandbookPromise = fetch(
      `${normalizedBase}assets/aistudio/Constitution_of_India___Article-wise_Notes_1d78236c.md`
    )
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load Constitution notes (${res.status})`);
        }
        return res.text();
      })
      .then((md) => parseConstitutionMarkdown(md));
  }
  return cachedHandbookPromise;
}

export const ONE_HOUR_MS = 60 * 60 * 1000;

export function getCurrentHourBucket(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / ONE_HOUR_MS);
}

export function getMsUntilNextHour(nowMs: number = Date.now()): number {
  const nextHourStart = (Math.floor(nowMs / ONE_HOUR_MS) + 1) * ONE_HOUR_MS;
  return Math.max(0, nextHourStart - nowMs);
}

export function formatMinutesSeconds(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function pickHourlyArticle(
  articles: ConstitutionArticle[],
  hourBucket: number,
  offset: number = 0
): ConstitutionArticle | null {
  if (articles.length === 0) return null;
  const order = seededShuffle(articles, 'civix-constitution-hourly-rotation-v1');
  const idx = ((hourBucket + offset) % order.length + order.length) % order.length;
  return order[idx] || null;
}
