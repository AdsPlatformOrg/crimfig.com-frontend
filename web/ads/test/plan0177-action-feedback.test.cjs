const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { ActionFeedback } = require('./fixtures/action-feedback.cjs');

test('action failures identify the outcome and expose recovery controls', () => {
  const markup = renderToStaticMarkup(createElement(ActionFeedback, {
    variant: 'destructive',
    title: 'Report could not be refreshed',
    action: createElement('button', null, 'Try again'),
  }, 'Showing the last successful report.'));
  assert.match(markup, /role="alert"/);
  assert.match(markup, /cf-alert--destructive/);
  assert.match(markup, /Report could not be refreshed/);
  assert.match(markup, /Showing the last successful report/);
  assert.match(markup, /<button>Try again<\/button>/);
});

test('confirmed and uncertain results use distinct styling and polite announcements', () => {
  for (const [variant, title] of [
    ['success', 'Decision recorded'],
    ['warning', 'Decision could not be confirmed'],
  ]) {
    const markup = renderToStaticMarkup(createElement(ActionFeedback, { variant, title }));
    assert.match(markup, /role="status"/);
    assert.match(markup, /aria-live="polite"/);
    assert.match(markup, new RegExp('cf-alert--' + variant));
    assert.match(markup, new RegExp(title));
  }
});
