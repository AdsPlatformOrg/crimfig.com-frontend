import { helpUrl } from '../origins';

/** Shown inside each app's own menu and footer. */
export function PageNotFound({ homeLabel }: { homeLabel: string }) {
  return (
    <main className="cf-marketing-section">
      <div className="cf-marketing-copy cf-not-found">
        <h1>Page not found</h1>
        <p>The address may be wrong, or the page may have moved.</p>
        <div className="cf-marketing-actions">
          <a href="/" className="cf-button cf-button--primary">{homeLabel}</a>
          <a href={helpUrl()} className="cf-button cf-button--outline">Get help</a>
        </div>
      </div>
    </main>
  );
}
