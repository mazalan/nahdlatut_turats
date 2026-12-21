export interface ShareLinks {
  whatsapp: string;
  x: string;
  facebook: string;
  telegram: string;
  linkedin: string;
}

export function buildSocialShareLinks(input: {
  url: string;
  title: string;
  summary?: string;
}): ShareLinks {
  const cleanUrl = input.url.trim();
  const cleanTitle = input.title.trim();
  const cleanSummary = input.summary?.trim();

  const waText = cleanSummary
    ? `${cleanTitle}\n\n${cleanSummary.slice(0, 160)}\n\n${cleanUrl}`
    : `${cleanTitle}\n${cleanUrl}`;

  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(waText)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(cleanTitle)}&url=${encodeURIComponent(cleanUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(cleanUrl)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(cleanUrl)}&text=${encodeURIComponent(cleanTitle)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(cleanUrl)}`,
  };
}
