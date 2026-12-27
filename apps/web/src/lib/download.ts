/** Makes the browser save a file. */
export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers only read the file after the click: the address must outlive it.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Makes the browser save a text as a file. */
export function downloadText(name: string, type: string, text: string): void {
  downloadBlob(name, new Blob([text], { type }));
}
