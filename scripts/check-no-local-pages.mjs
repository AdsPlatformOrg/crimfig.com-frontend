// Fails when a built website contains an unreleased page (PLAN-0217). Run it after the build.
//   node scripts/check-no-local-pages.mjs web/ads/.next
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const folder = process.argv[2];
if (!folder || !existsSync(path.join(folder, 'BUILD_ID'))) {
  console.error('A finished build is required');
  process.exit(1);
}
const found = [];
let checked = 0;
const visit = current => {
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const full = path.join(current, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'cache') visit(full); continue; }
    if (!entry.isFile() || !/\.(js|json|html|rsc|css|txt|map|body|meta)$/.test(entry.name)) continue;
    checked += 1;
    if (/partner-links|Partner links|affiliate/i.test(full) || /partner-links|Partner links|affiliate link/i.test(readFileSync(full, 'utf8'))) found.push(full);
  }
};
visit(folder);
if (!checked || found.length) {
  console.error(found.length ? `Unreleased pages found:\n${found.join('\n')}` : 'No built files were checked');
  process.exit(1);
}
console.log(`No unreleased pages in ${checked} built files`);
