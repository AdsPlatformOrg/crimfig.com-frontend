import assert from 'node:assert/strict';
import test from 'node:test';
import { countInlineStyles, findIncreases } from './check-inline-styles.mjs';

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

test('refuses new files and higher counts, and accepts lower ones', () => {
  assert.deepEqual(findIncreases({ a: 2, b: 2 }, { a: 1, b: 3, c: 1 }), [
    { file: 'b', count: 3, limit: 2 }, { file: 'c', count: 1, limit: 0 },
  ]);
  assert.deepEqual(findIncreases({ a: 2 }, {}), []);
});
