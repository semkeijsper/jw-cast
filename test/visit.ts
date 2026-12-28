/** Goes to an address, for code that reads the language and the video from it */
export async function visit(path: string) {
  await useRouter().push(path);
}

/** An empty value removes the cookie */
export function setCookie(name: string, value: string) {
  // eslint-disable-next-line unicorn/no-document-cookie -- useCookie would keep other instances in step by itself
  document.cookie = `${name}=${value}; path=/${value ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT'}`;
}
