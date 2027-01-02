// The name people read is CRIMFIG. Stops the old spellings (CrimFig, Crimfig) coming back in text on screen.
// Looks at strings, page text and message files. Comments and code names such as CrimFigLogo are not checked.
//   node scripts/check-brand-name.mjs          lists every old spelling
//   node scripts/check-brand-name.mjs --fix    changes them to CRIMFIG
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

// Chat, Reels, Stream and Tetris are not open to the public yet. Change them before they open.
const FOLDERS = ['web/ads/src', 'web/auth/src', 'web/billing/src', 'shared/ui', 'integrations/wordpress/crimfig-ads'];
// Code names, the X-CrimFig-... headers and the @CrimFig social address keep their spelling.
const OLD_NAME = /(?<![\w@]|X-)Crim[Ff]ig(?!\w)/g;
// The name saved on older accounts. It is compared with the saved value, never shown.
const SAVED_VALUES = ['CrimFig Promoter', 'CrimFig Publisher'];

/** Start of each old spelling that people could read in this file. */
export function oldNames(name, source) {
  const find = (start, end) => [...source.slice(start, end).matchAll(OLD_NAME)].map(match => start + match.index);
  if (!/\.[jt]sx?$/.test(name)) return find(0, source.length);
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = node => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      if (!SAVED_VALUES.includes(node.text)) found.push(...find(node.getStart(file, false), node.end));
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

export function filesToCheck(root) {
  return execFileSync('git', ['ls-files', '-z', '--', ...FOLDERS], { cwd: root, encoding: 'utf8' }).split('\0')
    .filter(file => /\.(tsx?|jsx?|json|php|txt)$/.test(file) && !/\.test\./.test(file));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  let count = 0;
  for (const name of filesToCheck(root)) {
    const file = path.join(root, name);
    let source = readFileSync(file, 'utf8');
    const found = oldNames(name, source);
    if (!found.length) continue;
    count += found.length;
    if (process.argv.includes('--fix')) {
      for (const at of found) source = `${source.slice(0, at)}CRIMFIG${source.slice(at + 7)}`;
      writeFileSync(file, source);
    } else {
      for (const at of found) console.error(`${name}:${source.slice(0, at).split('\n').length} write CRIMFIG`);
    }
  }
  if (process.argv.includes('--fix')) console.log(`Changed ${count}.`);
  else if (count) process.exitCode = 1;
  else console.log('The name is written CRIMFIG everywhere people read it.');
}
