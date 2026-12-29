// Stops new inline styles in Ads, Billing, Auth and shared/ui (PLAN-0209).
// Counts style={...} in each changed .tsx file and compares it with the same file before the change.
// A new file must have none, and an old file may not gain any. Renamed files keep their count.
//   node scripts/check-inline-styles.mjs [commit to compare with]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const FOLDERS = ['web/ads/src', 'web/billing/src', 'web/auth/src', 'shared/ui'];

/** Allowed: CSS variables only, such as style={{ '--value': percent }}, and passing a style prop through. */
function allowed(expression) {
  if (!expression) return false;
  if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression)) {
    return allowed(expression.expression);
  }
  if (ts.isIdentifier(expression)) return expression.text === 'style';
  if (ts.isPropertyAccessExpression(expression)) return expression.getText() === 'props.style';
  if (!ts.isObjectLiteralExpression(expression)) return false;
  return expression.properties.length > 0 && expression.properties.every(property => {
    if (!ts.isPropertyAssignment(property)) return false;
    const name = ts.isComputedPropertyName(property.name) ? property.name.expression : property.name;
    return (ts.isStringLiteral(name) || ts.isAsExpression(name) && ts.isStringLiteral(name.expression))
      && (ts.isStringLiteral(name) ? name : name.expression).text.startsWith('--');
  });
}

export function countInlineStyles(source) {
  const file = ts.createSourceFile('file.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let count = 0;
  const visit = node => {
    if (ts.isJsxAttribute(node) && node.name.getText() === 'style') {
      const value = node.initializer;
      if (!(value && ts.isJsxExpression(value) && allowed(value.expression))) count += 1;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return count;
}

/** Reads `git diff --name-status -z -M`: the files that still exist, with the name each had before. */
export function readChanges(output) {
  const parts = output.split('\0');
  const changes = [];
  for (let index = 0; parts[index];) {
    const status = parts[index++][0];
    const before = parts[index++];
    const after = status === 'R' || status === 'C' ? parts[index++] : before;
    if (status !== 'D') changes.push({ file: after, before: status === 'A' || status === 'C' ? null : before });
  }
  return changes.filter(({ file }) => file.endsWith('.tsx') && FOLDERS.some(folder => file.startsWith(`${folder}/`)));
}

/** Changed files with more inline styles than before. A new or copied file must have none. */
export function findIncreases(changes, readBefore, readAfter) {
  return changes
    .map(({ file, before }) => ({ file, count: countInlineStyles(readAfter(file)), limit: before ? countInlineStyles(readBefore(before)) : 0 }))
    .filter(({ count, limit }) => count > limit);
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 });
  // By default, compare with the point where this branch left dev. GitHub passes the exact commit.
  const base = process.argv[2] ?? git('merge-base', 'origin/dev', 'HEAD').trim();
  // Files not yet added to git count as new.
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).map(file => `A\0${file}\0`).join('');
  const changes = readChanges(git('diff', '--name-status', '-z', '-M', base, '--') + untracked);
  const increases = findIncreases(changes, file => git('show', `${base}:${file}`), file => readFileSync(path.join(root, file), 'utf8'));
  for (const { file, count, limit } of increases) console.error(`${file}: ${count} inline styles, limit ${limit}`);
  if (increases.length) {
    console.error('\nDo not add inline styles. Use shared components, tokens or tw: classes. See STYLING.md.');
    process.exitCode = 1;
  } else console.log(`No new inline styles in ${changes.length} changed screen files.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
