/**
 * Barlow Condensed (700/800) as font data for share images, fetched from Google Fonts
 * when the image is built. Only the characters in `text` are included, so it's tiny.
 * Returns null if the fetch fails; the image then falls back to the default font.
 */
export async function barlow(weight: 700 | 800, text: string) {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@${weight}&text=${encodeURIComponent(text)}`)
    ).text();
    const url = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}
