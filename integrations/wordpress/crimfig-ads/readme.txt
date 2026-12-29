=== Crimfig Ads ===
Requires at least: 6.3
Requires PHP: 8.1
Stable tag: 0.1.3
License: GPL-2.0-or-later

== Installation ==

1. For the controlled pilot, upload the versioned ZIP in Plugins → Add Plugin and activate it.
2. Open the intended site in Crimfig Publisher Hub → Websites & Ad Slots and generate a WordPress pairing code.
3. Enter the code in Settings → Crimfig Ads in WordPress. Purge cached homepage HTML, then verify ownership.
4. Create an ad slot in Crimfig and refresh the list in WordPress.
5. Select it in the Crimfig Ad Slot block or copy the shortcode shown next to the slot. The editor preview is a placeholder.
6. Publish the page, then use **Check placement** in WordPress to see installation status, observed delivery, and the first valid viewable impression on paid inventory since pairing. These metrics apply to the entire slot. Actual delivery depends on slot approval and available ads.

Disconnect from Settings → Crimfig Ads before uninstalling, or revoke the connection in Crimfig. After disconnecting, pausing or removing a placement, purge any cached pages containing it. The plugin refreshes its connection using WordPress cron. A remote revocation can take until the next refresh to clear the plugin's cached slot list.

== External service ==

Pairing sends a pairing code and your site's public URL to the Crimfig Ads API at https://api-ads.crimfig.com. After pairing, the plugin sends an installation credential to refresh slot and verification status or request a disconnect. Public placement markup includes the public site-verification token and slot identifiers. The Crimfig SDK requests and measures ads on pages with published placements, sending slot and page information to Crimfig. This version uses the SDK's restricted measurement setting for unknown consent.

Crimfig Privacy Policy: https://ads.crimfig.com/privacy

== Staging ==

On a disposable WordPress staging site, the operator can define CRIMFIG_ADS_API_ORIGIN in wp-config.php using the approved Crimfig staging HTTPS origin without a trailing slash. Generate the pairing code in the matching Crimfig environment. For the public pilot, use the default production origin.
