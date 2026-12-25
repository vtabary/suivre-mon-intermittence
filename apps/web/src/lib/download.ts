/** Makes the browser save a text as a file. */
export function downloadText(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers only read the file after the click: the address must outlive it.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
