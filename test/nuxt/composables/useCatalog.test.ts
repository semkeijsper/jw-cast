import type { Category } from '~/common/types';
import { createPinia, disposePinia, getActivePinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { useCatalog } from '~/features/browse/useCatalog';
import { visit } from '../../visit';

const { fetchCategory } = vi.hoisted(() => ({
  fetchCategory: vi.fn<(code: string, name: string) => Promise<Category | null>>(),
}));
vi.mock('~/common/api', () => ({
  fetchCategory,
  fetchLanguages: () => new Promise(() => {}),
  fetchTranslations: () => Promise.resolve({}),
}));

async function category(code: string, key: string): Promise<Category> {
  return { key, name: `${key} in ${code}`, media: [] };
}

let scope = effectScope();
beforeEach(async() => {
  scope = effectScope();
  setActivePinia(createPinia());
  clearNuxtData();
  await visit('/nl');
});
afterEach(() => {
  scope.stop();
  disposePinia(getActivePinia()!);
  fetchCategory.mockReset();
});

it('keeps the order, without the categories that the language lacks', async() => {
  fetchCategory.mockImplementation(async(code, key) => (key === 'StudioTalks' ? null : category(code, key)));
  const catalog = scope.run(useCatalog)!;

  await vi.waitFor(() => expect(catalog.categories.value.map(c => c.name)).toEqual([
    'LatestVideos in O',
    'StudioMonthlyPrograms in O',
    'StudioNewsReports in O',
  ]));
  expect(catalog.isEmpty.value).toBe(false);
  expect(catalog.failed.value).toBe(false);
});

it('is empty when the language has none', async() => {
  fetchCategory.mockResolvedValue(null);
  const catalog = scope.run(useCatalog)!;
  expect(catalog.isEmpty.value).toBe(false);

  await vi.waitFor(() => expect(catalog.isEmpty.value).toBe(true));
});

it('shows the other categories when one fails, and can be tried again', async() => {
  fetchCategory.mockImplementation((code, key) =>
    (key === 'StudioTalks' ? Promise.reject(new Error('down')) : category(code, key)));
  const catalog = scope.run(useCatalog)!;
  await vi.waitFor(() => expect(catalog.failed.value).toBe(true));
  expect(catalog.categories.value).toHaveLength(3);
  expect(catalog.isEmpty.value).toBe(false);

  fetchCategory.mockReset().mockImplementation(category);
  catalog.retry();
  await vi.waitFor(() => expect(catalog.categories.value).toHaveLength(4));
  expect(catalog.failed.value).toBe(false);
});
