/** jw.org writes its messages and a few other texts in HTML */
export function plainText(text: string): string {
  if (!/[&<]/.test(text)) {
    return text;
  }
  const { body } = new DOMParser().parseFromString(text.replaceAll('<li>', '\n• '), 'text/html');
  return body.textContent.trim();
}
