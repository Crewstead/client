/** A file name from a title: no characters file systems refuse. */
export function fileName(title: string, extension: string, fallback = 'Untitled') {
  const name = title
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return `${name.slice(0, 80) || fallback}${extension}`;
}

/** Saves text as a file through the browser's download. */
export function saveFile(name: string, text: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
