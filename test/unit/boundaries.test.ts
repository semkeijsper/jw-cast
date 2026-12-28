import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, it } from 'vitest';

// The other features each feature may use. Everything may use `common`, `common`
// uses no feature, and the page, app.vue and the plugins may use them all.
const allowed: Record<string, string[]> = {
  browse: [],
  search: [],
  cast: [],
  player: ['cast'],
};
const exceptions = ['app/common/compat.ts uses CastWindow of cast'];

const featureOf = (path: string) => /^app\/features\/([^/]+)/.exec(path)?.[1];

const files = globSync('app/{common,config,features}/**/*.{ts,vue}').map(path => ({
  path: path.replaceAll('\\', '/'),
  code: readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|\s)\/\/.*/g, ''),
}));

// Auto-imports leave no import to look for, so this looks for the names themselves
const names = files.flatMap(({ path, code }) => {
  const feature = featureOf(path);
  if (!feature) {
    return [];
  }
  const exported = path.endsWith('.vue')
    ? [basename(path, '.vue')]
    : [...code.matchAll(/^export (?:async )?(?:function|const|let|class|interface|type) (\w+)/gm)].map(match => match[1]!);
  return exported.map(name => ({ name, feature }));
});

function uses(code: string, name: string) {
  const tag = name.replace(/(?<!^)([A-Z])/g, '-$1').toLowerCase();
  return new RegExp(String.raw`\b(?:Lazy)?${name}\b|<(?:lazy-)?${tag}[\s/>]`).test(code);
}

it('finds the code of every feature', () => {
  expect(new Set(names.map(({ feature }) => feature))).toEqual(new Set(Object.keys(allowed)));
});

it('uses nothing of a feature that is off limits', () => {
  const crossings = files.flatMap(({ path, code }) => {
    const own = featureOf(path);
    const offLimits = (feature: string) => feature !== own && !(own && allowed[own]?.includes(feature));
    const imported = [...code.matchAll(/['"](?:[~@]\/features|\.\.(?:\/features)?)\/(\w+)\//g)]
      .map(match => match[1]!)
      .filter(feature => feature in allowed && offLimits(feature));
    return [
      ...names
        .filter(({ name, feature }) => offLimits(feature) && uses(code, name))
        .map(({ name, feature }) => `${path} uses ${name} of ${feature}`),
      // An import that renames everything it takes shows none of the names
      ...imported
        .filter(feature => !names.some(entry => entry.feature === feature && uses(code, entry.name)))
        .map(feature => `${path} imports from ${feature}`),
    ];
  });
  expect(crossings).toEqual(exceptions);
});
