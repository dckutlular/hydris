type EmbedProvider = {
  pattern: RegExp;
  toEmbedUrl: (match: RegExpMatchArray, hostname?: string) => string;
};

const EMBED_PROVIDERS: EmbedProvider[] = [
  // YouTube: youtube.com/watch?v=ID, youtube.com/shorts/ID
  {
    pattern: /youtube\.com\/watch\?v=([^&#]+)/,
    toEmbedUrl: (m) => `https://www.youtube.com/embed/${m[1]}`,
  },
  {
    pattern: /youtube\.com\/shorts\/([^?&#]+)/,
    toEmbedUrl: (m) => `https://www.youtube.com/embed/${m[1]}`,
  },
  // YouTube live: youtube.com/live/ID
  {
    pattern: /youtube\.com\/live\/([^?&#]+)/,
    toEmbedUrl: (m) => `https://www.youtube.com/embed/${m[1]}`,
  },
  // YouTube short links: youtu.be/ID
  {
    pattern: /youtu\.be\/([^?&#]+)/,
    toEmbedUrl: (m) => `https://www.youtube.com/embed/${m[1]}`,
  },
  // YouTube embeds keep their player options
  {
    pattern: /^https:\/\/www\.youtube\.com\/embed\/.+/,
    toEmbedUrl: (m) => m[0],
  },
  // Vimeo: vimeo.com/ID
  {
    pattern: /vimeo\.com\/(\d+)/,
    toEmbedUrl: (m) => `https://player.vimeo.com/video/${m[1]}`,
  },
  // Dailymotion: dailymotion.com/video/ID
  {
    pattern: /dailymotion\.com\/video\/([^?&#]+)/,
    toEmbedUrl: (m) => `https://www.dailymotion.com/embed/video/${m[1]}`,
  },
];

const YOUTUBE_VIDEO_ID =
  /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|live\/|shorts\/|embed\/))([\w-]{11})/;

// Takes a video link or a pasted embed code. Browsers only autoplay muted video.
export function toYouTubeCameraUrl(input: string): string | null {
  const id = input.match(YOUTUBE_VIDEO_ID)?.[1];
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&mute=1` : null;
}

function matchEmbedProvider(
  url: string,
): { provider: EmbedProvider; match: RegExpMatchArray } | null {
  for (const provider of EMBED_PROVIDERS) {
    const match = url.match(provider.pattern);
    if (match) return { provider, match };
  }
  return null;
}

function isKnownEmbedUrl(url: string): boolean {
  return matchEmbedProvider(url) !== null;
}

export function canEmbedFullscreen(url: string, firstPartyBaseUrl: string): boolean {
  if (isKnownEmbedUrl(url)) return true;

  try {
    const firstPartyUrl = new URL(firstPartyBaseUrl);
    if (firstPartyUrl.origin === "null") return false;
    return new URL(url, firstPartyUrl).origin === firstPartyUrl.origin;
  } catch {
    return false;
  }
}

export function toEmbedUrl(url: string, hostname?: string): string {
  const result = matchEmbedProvider(url);
  if (!result) return url;
  return result.provider.toEmbedUrl(result.match, hostname);
}
