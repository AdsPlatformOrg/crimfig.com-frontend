import assert from 'node:assert/strict';
import test from 'node:test';
import { oldNames } from './check-brand-name.mjs';

const count = (source, name = 'page.tsx') => oldNames(name, source).length;

test('finds the old spellings in text people read', () => {
  assert.equal(count("const title = 'About CrimFig';"), 1);
  assert.equal(count('const a = <p title="Crimfig Ads">New to CrimFig?</p>;'), 2);
  assert.equal(count('const a = `CrimFig ${app} on Crimfig`;'), 2);
  assert.equal(count('{"About CrimFig": {"fr": "À propos de CrimFig"}}', 'messages.json'), 2);
});

test('leaves the right name, code names, headers, the social address and comments alone', () => {
  assert.equal(count("const title = 'CRIMFIG Ads'; // CrimFig\nimport { CrimFigLogo } from './CrimFigLogo';"), 0);
  assert.equal(count("const h = { 'X-CrimFig-Time': '1', site: '@CrimFig', code: '<CrimFigAd />' };"), 0);
  assert.equal(count("name === 'CrimFig Promoter'"), 0);
});
