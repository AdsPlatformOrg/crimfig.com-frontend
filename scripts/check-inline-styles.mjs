// Stops new inline styles in Ads, Billing, Auth and shared/ui (PLAN-0209).
// Counts style={...} in every .tsx file and compares it with inline-styles.json.
// A new file must have none, and an old file may only go down.
//   node scripts/check-inline-styles.mjs            check
//   node scripts/check-inline-styles.mjs --update   save lower counts
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

/** Files that have more inline styles than the saved list allows. */
export function findIncreases(saved, current) {
  return Object.entries(current)
    .filter(([file, count]) => count > (saved[file] ?? 0))
    .map(([file, count]) => ({ file, count, limit: saved[file] ?? 0 }));
}

function scan(root) {
  const counts = {};
  for (const folder of FOLDERS) {
    for (const entry of readdirSync(path.join(root, folder), { recursive: true })) {
      const name = String(entry);
      if (!name.endsWith('.tsx') || name.split(path.sep).includes('node_modules')) continue;
      const count = countInlineStyles(readFileSync(path.join(root, folder, name), 'utf8'));
      if (count) counts[`${folder}/${name.split(path.sep).join('/')}`] = count;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const listPath = path.join(root, 'scripts', 'inline-styles.json');
  const current = scan(root);
  const total = Object.values(current).reduce((sum, count) => sum + count, 0);
  const update = process.argv.includes('--update');
  if (!existsSync(listPath)) {
    if (!update) throw new Error('scripts/inline-styles.json is missing.');
    writeFileSync(listPath, `${JSON.stringify(current, null, 2)}\n`);
    console.log(`Saved ${total} inline styles.`);
    return;
  }
  const saved = JSON.parse(readFileSync(listPath, 'utf8'));
  const increases = findIncreases(saved, current);
  if (increases.length) {
    for (const { file, count, limit } of increases) console.error(`${file}: ${count} inline styles, limit ${limit}`);
    console.error('\nDo not add inline styles. Use shared components, tokens or tw: classes. See STYLING.md.');
    process.exitCode = 1;
    return;
  }
  if (update) writeFileSync(listPath, `${JSON.stringify(current, null, 2)}\n`);
  const before = Object.values(saved).reduce((sum, count) => sum + count, 0);
  console.log(`${total} inline styles, limit ${before}.`);
  if (total < before && !update) console.log('Some were removed. Save the lower limit: node scripts/check-inline-styles.mjs --update');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
