import type { Language } from '~/common/types';
import { plainText } from '~/common/plainText';

export function languageLabel(item: Language): string {
  return plainText(item.name === item.vernacular ? item.name : `${item.name} (${item.vernacular})`);
}
