<?php

// Isolate the renderer from WordPress. This does not exercise a running WordPress site.
define('ABSPATH', __DIR__);
$options = [];
$enqueued = [];
$preview = false;

function add_action(...$args): void {}
function add_filter(...$args): void {}
function register_activation_hook(...$args): void {}
function register_deactivation_hook(...$args): void {}
function get_option($key, $default) { return $GLOBALS['options'][$key] ?? $default; }
function home_url($path): string { return 'https://publisher.example.com' . $path; }
function is_admin(): bool { return false; }
function is_preview(): bool { return $GLOBALS['preview']; }
function is_feed(): bool { return false; }
function wp_enqueue_script($handle): void { $GLOBALS['enqueued'][$handle] = true; }
function esc_attr($value): string { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }

require __DIR__ . '/crimfig-ads/crimfig-ads.php';

function expect_result(bool $condition, string $label): void {
    if (!$condition) {
        throw new RuntimeException($label);
    }
    echo 'PASS ', $label, PHP_EOL;
}

$slot = 'cf-slot-network-approved';
expect_result(crimfig_ads_render_slot($slot) === '', 'disconnected placements emit no markup');
$options[CRIMFIG_ADS_OPTION] = [
    'homeUrl' => home_url('/'),
    'apiOrigin' => CRIMFIG_ADS_API_ORIGIN,
    'connectionToken' => 'private-sample-token',
    'slots' => [['tag' => $slot, 'format' => 'general', 'height' => null, 'responsive' => true]],
];
expect_result(crimfig_ads_render_slot($slot . '-unknown') === '', 'unknown slots emit no markup');
$preview = true;
expect_result(crimfig_ads_render_slot($slot) === '' && !$enqueued, 'previews emit no markup and enqueue no SDK');
$preview = false;
$markup = crimfig_ads_render_slot($slot);
expect_result(str_contains($markup, 'data-ad-slot="' . $slot . '"')
    && str_contains($markup, 'data-cf-api-base="https://api-ads.crimfig.com"')
    && str_contains($markup, 'data-cf-consent="unknown"')
    && str_contains($markup, 'data-cf-height="0"')
    && !str_contains($markup, 'private-sample-token')
    && isset($enqueued['crimfig-ads-sdk']), 'owned placements use the SDK contract without leaking credentials');
$options[CRIMFIG_ADS_OPTION]['homeUrl'] = 'https://different.example.com/';
expect_result(crimfig_ads_render_slot($slot) === '', 'a changed site URL invalidates cached placements');
