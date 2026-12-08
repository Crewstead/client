import '@crewstead/ui/chat-backdrop.css';

// Chat backgrounds: a picture behind every chat and, in place of it, one per model. For now they stay
// in this browser only; the hub does not know about them yet.

/**
 * A saved picture: the image as a data URL, the light accent colour taken from it, how much of the
 * page colour lies over it and how strongly it is blurred (both in percent).
 */
export type Background = { image: string; accent?: string; dim?: number; blur?: number };
type Saved = { all?: Background; models: Record<string, Background> };

const key = 'crewstead:chat-backgrounds';
/** Pictures are shrunk to this many pixels on their longer side before they are kept. */
const longest = 1920;
/** Model replies sit on their own surface over a picture, so it needs only a little darkening. */
const defaultDim = 45;
/** Full blur, in CSS pixels: enough to leave only soft colour. */
const blurMost = 40;

function load(): Saved {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { models: {}, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    // Storage blocked or unreadable: no backgrounds.
  }
  return { models: {} };
}

/** The picture's main hue as a light colour, so buttons and highlights match it; none if it is grey. */
function accentOf(bitmap: ImageBitmap) {
  const size = 32;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  let x = 0;
  let y = 0;
  let weight = 0;
  let saturation = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const [r, g, b] = [pixels[index]! / 255, pixels[index + 1]! / 255, pixels[index + 2]! / 255];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    // Grey, near-black and near-white pixels say nothing about the picture's colour.
    if (chroma < 0.08 || max < 0.15) continue;
    const hue =
      max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    const angle = (hue / 6) * 2 * Math.PI;
    x += Math.cos(angle) * chroma;
    y += Math.sin(angle) * chroma;
    weight += chroma;
    saturation += chroma * (chroma / (1 - Math.abs(max + min - 1) || 1));
  }
  if (weight < (size * size) / 40) return undefined;
  const hue = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  const strength = Math.round(Math.min(70, Math.max(35, (saturation / weight) * 100)));
  return `hsl(${hue} ${strength}% 84%)`;
}

async function prepare(file: File): Promise<Background> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture this browser can show.');
  });
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const accent = accentOf(bitmap);
  bitmap.close();
  return {
    image: canvas.toDataURL('image/webp', 0.82),
    ...(accent ? { accent } : {}),
    dim: defaultDim,
    blur: 0,
  };
}

class ChatBackgrounds {
  saved = $state<Saved>(load());
  // Pages show each picture from an object URL, so the long data URL is not copied into styles.
  private urls = new Map<string, string>();

  /** The background a chat on this model shows: its model's own, else the one for every chat. */
  for(modelId: string) {
    return this.saved.models[modelId] ?? this.saved.all;
  }

  /** Inline style for a chat's main column: the picture and its accent, or nothing. */
  style(modelId: string) {
    const background = this.for(modelId);
    return background && this.styleOf(background);
  }

  /** The picture as CSS variables (chat-backdrop.css draws it), for a chat or a preview. */
  styleOf(background: Background) {
    const accent = background.accent ? `--accent:${background.accent};` : '';
    const blur = ((Number(background.blur) || 0) / 100) * blurMost;
    return `--backdrop:url(${this.url(background.image)});--backdrop-dim:${background.dim ?? defaultDim}%;--backdrop-blur:${blur}px;${accent}`;
  }

  /** Reads a picture file into a background to preview; nothing is kept yet. */
  read(file: File) {
    return prepare(file);
  }

  save(modelId: string | undefined, background: Background) {
    const next: Saved = modelId
      ? { ...this.saved, models: { ...this.saved.models, [modelId]: background } }
      : { ...this.saved, all: background };
    this.keep(next);
  }

  clear(modelId: string | undefined) {
    const models = { ...this.saved.models };
    if (modelId) delete models[modelId];
    this.keep(modelId ? { ...this.saved, models } : { models });
  }

  private keep(next: Saved) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      throw new Error('Not enough room in this browser for another picture. Remove one first.');
    }
    this.saved = next;
  }

  private url(image: string) {
    let url = this.urls.get(image);
    if (!url) {
      const [head, data] = image.split(',');
      const type = /^data:([^;]+)/.exec(head!)?.[1] ?? 'image/webp';
      const bytes = Uint8Array.from(atob(data!), (char) => char.charCodeAt(0));
      url = URL.createObjectURL(new Blob([bytes], { type }));
      this.urls.set(image, url);
    }
    return url;
  }
}

export const chatBackgrounds = new ChatBackgrounds();
