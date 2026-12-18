import type { SourceRange } from '@studypath/contracts';
import { UnprocessableError } from '../shared/errors.js';
import { assertUrlSafe } from './ssrf.js';

const UA = 'StudyPathBot/0.1 (+learning planner; respects robots)';
const TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS ?? 15000);
const MAX_BYTES = Number(process.env.MAX_FETCH_BYTES ?? 5_000_000);

export interface FetchedResource {
  title: string | null;
  text: string;
  range?: SourceRange; // total span, used to proportion chunks
}

async function fetchText(url: URL, accept: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new UnprocessableError(`Fetch failed with HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) {
      throw new UnprocessableError('Resource is too large to fetch');
    }
    return new TextDecoder('utf-8').decode(buf);
  } catch (err) {
    if (err instanceof UnprocessableError) throw err;
    if ((err as Error)?.name === 'AbortError') {
      throw new UnprocessableError('Fetch timed out');
    }
    throw new UnprocessableError(`Could not fetch the resource: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function titleFromHtml(html: string): string | null {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  if (og?.[1]) return og[1].trim();
  const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return t?.[1]?.trim() ?? null;
}

export async function fetchArticle(rawUrl: string): Promise<FetchedResource> {
  const url = await assertUrlSafe(rawUrl);
  const html = await fetchText(url, 'text/html,application/xhtml+xml');
  const text = stripHtml(html);
  if (text.length < 40) {
    throw new UnprocessableError('Could not extract readable text from this page');
  }
  return { title: titleFromHtml(html), text };
}

export function youtubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
    if (u.hostname.endsWith('youtube.com')) {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(embed|v|shorts)\/([^/?]+)/);
      if (m) return m[2] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

interface CaptionTrack {
  baseUrl: string;
  languageCode?: string;
  kind?: string;
}

export async function fetchYouTube(rawUrl: string): Promise<FetchedResource> {
  const id = youtubeId(rawUrl);
  if (!id) throw new UnprocessableError('Not a recognisable YouTube URL');

  const watch = await assertUrlSafe(`https://www.youtube.com/watch?v=${id}`);
  const page = await fetchText(watch, 'text/html');

  const prMatch = page.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]*?\})\s*;\s*(?:var|<\/script>)/);
  let title: string | null = titleFromHtml(page)?.replace(/ - YouTube$/, '') ?? null;
  let lengthSeconds: number | undefined;
  let tracks: CaptionTrack[] = [];

  if (prMatch?.[1]) {
    try {
      const pr = JSON.parse(prMatch[1]);
      title = pr?.videoDetails?.title ?? title;
      const len = Number(pr?.videoDetails?.lengthSeconds);
      if (Number.isFinite(len)) lengthSeconds = len;
      tracks = pr?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    } catch {
      // fall through to the no-transcript error below
    }
  }

  if (tracks.length === 0) {
    throw new UnprocessableError(
      'No captions available for this video. Paste the transcript or a summary instead.',
    );
  }

  const track = tracks.find((t) => t.languageCode?.startsWith('en')) ?? tracks[0]!;
  const capUrl = await assertUrlSafe(`${track.baseUrl}&fmt=json3`);
  const capRaw = await fetchText(capUrl, 'application/json');

  let text = '';
  try {
    const cap = JSON.parse(capRaw);
    const events: { segs?: { utf8?: string }[] }[] = cap.events ?? [];
    text = events
      .flatMap((e) => (e.segs ?? []).map((s) => s.utf8 ?? ''))
      .join('')
      .replace(/\n+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  } catch {
    throw new UnprocessableError('Could not parse the video transcript. Paste it instead.');
  }

  if (text.length < 40) {
    throw new UnprocessableError('The transcript was empty. Paste it instead.');
  }

  return {
    title,
    text,
    range: lengthSeconds ? { unit: 'seconds', start: 0, end: lengthSeconds } : undefined,
  };
}

export function fetchPastedText(text: string, title?: string): FetchedResource {
  return {
    title: title ?? null,
    text,
    range: { unit: 'chars', start: 0, end: text.length },
  };
}
