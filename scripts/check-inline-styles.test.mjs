import assert from 'node:assert/strict';
import test from 'node:test';
import { countInlineStyles, findIncreases, readChanges } from './check-inline-styles.mjs';

test('counts fixed, mixed, spread and variable styles', () => {
  for (const style of ["{ color: 'red' }", "{ '--x': 1, color: 'red' }", '{ ...base }', 'box', 'open ? a : b', '{}']) {
    assert.equal(countInlineStyles(`const A = () => <p style={${style}} />;`), 1, style);
  }
});

test('allows CSS variables and passing a style prop through', () => {
  for (const style of ["{ '--value': percent }", "{ '--value': percent } as CSSProperties", "{ ['--value' as string]: 1 }", 'style', 'props.style']) {
    assert.equal(countInlineStyles(`const A = () => <p style={${style}} />;`), 0, style);
  }
});

test('ignores comments and text', () => {
  assert.equal(countInlineStyles("// style={{ color: 'red' }}\nconst A = () => <p>{'style={{}}'}</p>;"), 0);
});

test('refuses new files and higher counts, and accepts lower ones and renames', () => {
  const styles = count => `const A = () => <>${"<p style={{ color: 'red' }} />".repeat(count)}</>;`;
  const before = { 'web/ads/src/b.tsx': 2, 'web/ads/src/old.tsx': 4, 'web/ads/src/less.tsx': 2 };
  const after = { 'web/ads/src/b.tsx': 3, 'web/ads/src/new.tsx': 1, 'web/ads/src/moved.tsx': 4, 'web/ads/src/less.tsx': 1, 'web/ads/src/copy.tsx': 4 };
  const output = ['M', 'web/ads/src/b.tsx', 'A', 'web/ads/src/new.tsx', 'R090', 'web/ads/src/old.tsx', 'web/ads/src/moved.tsx',
    'M', 'web/ads/src/less.tsx', 'D', 'web/ads/src/gone.tsx', 'C100', 'web/ads/src/old.tsx', 'web/ads/src/copy.tsx',
    'M', 'web/ads/src/a.ts', 'M', 'web/ads/test/a.tsx', ''].join('\0');
  assert.deepEqual(findIncreases(readChanges(output), file => styles(before[file]), file => styles(after[file])), [
    { file: 'web/ads/src/b.tsx', count: 3, limit: 2 }, { file: 'web/ads/src/new.tsx', count: 1, limit: 0 }, { file: 'web/ads/src/copy.tsx', count: 4, limit: 0 },
  ]);
  assert.deepEqual(readChanges(''), []);
});
