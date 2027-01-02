<?php
/**
 * Plugin Name: CRIMFIG Ads
 * Description: Connect a publisher website and place CRIMFIG ad slots.
 * Version: 0.1.4
 * Requires at least: 6.3
 * Requires PHP: 8.1
 * License: GPL-2.0-or-later
 */

defined('ABSPATH') || exit;

const CRIMFIG_ADS_OPTION = 'crimfig_ads_installation';
if (!defined('CRIMFIG_ADS_API_ORIGIN')) {
    define('CRIMFIG_ADS_API_ORIGIN', 'https://api-ads.crimfig.com');
}

function crimfig_ads_installation(): array {
    $installation = get_option(CRIMFIG_ADS_OPTION, []);
    if (!is_array($installation) || ($installation['homeUrl'] ?? '') !== home_url('/')
        || ($installation['apiOrigin'] ?? '') !== CRIMFIG_ADS_API_ORIGIN) {
        return [];
    }
    return $installation;
}

function crimfig_ads_request(string $method, string $path, string $token = '', ?array $body = null) {
    $args = ['method' => $method, 'timeout' => 15, 'redirection' => 0, 'headers' => ['Accept' => 'application/json']];
    if ($token !== '') {
        $args['headers']['Authorization'] = 'Bearer ' . $token;
    }
    if ($body !== null) {
        $args['headers']['Content-Type'] = 'application/json';
        $args['body'] = wp_json_encode($body);
    }
    $response = wp_safe_remote_request(CRIMFIG_ADS_API_ORIGIN . '/api/v1/' . $path, $args);
    if (is_wp_error($response)) {
        return new WP_Error('unavailable', 'CRIMFIG could not be reached. Please try again.');
    }
    $status = wp_remote_retrieve_response_code($response);
    $payload = json_decode(wp_remote_retrieve_body($response), true);
    if ($status === 401) {
        return new WP_Error('unauthorized', 'The pairing code or connection is invalid.');
    }
    if ($status < 200 || $status >= 300 || ($payload['status'] ?? null) !== 'success') {
        return new WP_Error('unavailable', 'CRIMFIG could not confirm the request. Please try again.');
    }
    return $payload['data'] ?? null;
}

function crimfig_ads_handle_action(): void {
    if (!current_user_can('manage_options')) {
        wp_die('You do not have permission to manage this connection.', '', ['response' => 403]);
    }
    check_admin_referer('crimfig_ads_installation');
    $action = isset($_POST['crimfig_operation']) && is_string($_POST['crimfig_operation'])
        ? sanitize_key(wp_unslash($_POST['crimfig_operation'])) : '';
    $installation = crimfig_ads_installation();
    $token = $installation['connectionToken'] ?? '';
    $message = 'invalid';
    if ($action === 'pair') {
        $code = isset($_POST['crimfig_pairing_code']) && is_string($_POST['crimfig_pairing_code'])
            ? trim(wp_unslash($_POST['crimfig_pairing_code'])) : '';
        if (preg_match('/\A[A-Za-z0-9_-]{32}\z/', $code)) {
            $result = crimfig_ads_request('POST', 'promoters/wordpress/exchange', '', [
                'code' => $code, 'siteUrl' => home_url('/'),
            ]);
            if (is_array($result) && !empty($result['connectionToken']) && !empty($result['verificationToken'])) {
                $result['homeUrl'] = home_url('/');
                $result['apiOrigin'] = CRIMFIG_ADS_API_ORIGIN;
                update_option(CRIMFIG_ADS_OPTION, $result, false);
                $message = 'paired';
            } elseif (is_wp_error($result)) {
                $message = $result->get_error_code();
            }
        }
    } elseif ($token !== '' && $action === 'disconnect') {
        $result = crimfig_ads_request('DELETE', 'promoters/wordpress/connection', $token);
        if (!is_wp_error($result)) {
            delete_option(CRIMFIG_ADS_OPTION);
            $message = 'disconnected';
        } else {
            $message = $result->get_error_code();
        }
    } elseif ($token !== '' && $action === 'diagnostics') {
        $slot_id = isset($_POST['crimfig_diagnostic_slot']) && is_string($_POST['crimfig_diagnostic_slot'])
            ? sanitize_text_field(wp_unslash($_POST['crimfig_diagnostic_slot'])) : '';
        if (wp_is_uuid($slot_id) && in_array($slot_id, array_column($installation['slots'] ?? [], 'id'), true)) {
            $result = crimfig_ads_request('GET', 'promoters/wordpress/connection/slots/' . $slot_id . '/diagnostics', $token);
            if (is_array($result) && (crimfig_ads_installation()['connectionToken'] ?? '') === $token) {
                $latest = crimfig_ads_installation();
                $names = array_column($latest['slots'] ?? [], 'name', 'id');
                $latest['diagnostic'] = [
                    'slotId' => $slot_id,
                    'slotName' => $names[$slot_id] ?? $slot_id,
                    'checkedAt' => time(),
                    'data' => $result,
                ];
                update_option(CRIMFIG_ADS_OPTION, $latest, false);
                $message = 'diagnostics';
            } elseif (is_wp_error($result)) {
                $message = $result->get_error_code();
            }
        } else {
            $message = 'invalid_slot';
        }
    } elseif ($token !== '' && in_array($action, ['verify', 'refresh'], true)) {
        $result = $action === 'verify'
            ? crimfig_ads_request('POST', 'verification/wordpress', $token)
            : null;
        if (!is_wp_error($result)) {
            $result = crimfig_ads_request('GET', 'promoters/wordpress/connection', $token);
        }
        if (is_array($result) && ($result['websiteId'] ?? null) === ($installation['websiteId'] ?? null)) {
            update_option(CRIMFIG_ADS_OPTION, array_merge($installation, $result), false);
            $message = 'refreshed';
        } elseif (is_wp_error($result)) {
            $message = $result->get_error_code();
            if ($message === 'unauthorized') {
                delete_option(CRIMFIG_ADS_OPTION);
            }
        }
    }
    wp_safe_redirect(add_query_arg(['page' => 'crimfig-ads', 'crimfig_result' => $message], admin_url('options-general.php')));
    exit;
}
add_action('admin_post_crimfig_ads_installation', 'crimfig_ads_handle_action');

register_activation_hook(__FILE__, static function (): void {
    if (!wp_next_scheduled('crimfig_ads_refresh_installation')) {
        wp_schedule_event(time() + HOUR_IN_SECONDS, 'hourly', 'crimfig_ads_refresh_installation');
    }
});

register_deactivation_hook(__FILE__, static function (): void {
    wp_clear_scheduled_hook('crimfig_ads_refresh_installation');
});

add_action('crimfig_ads_refresh_installation', static function (): void {
    $installation = crimfig_ads_installation();
    $token = $installation['connectionToken'] ?? '';
    if ($token === '') {
        return;
    }
    $result = crimfig_ads_request('GET', 'promoters/wordpress/connection', $token);
    if ((crimfig_ads_installation()['connectionToken'] ?? '') !== $token) {
        return;
    }
    if (is_array($result) && ($result['websiteId'] ?? null) === ($installation['websiteId'] ?? null)) {
        update_option(CRIMFIG_ADS_OPTION, array_merge($installation, $result), false);
    } elseif (is_wp_error($result) && $result->get_error_code() === 'unauthorized') {
        delete_option(CRIMFIG_ADS_OPTION);
    }
});

function crimfig_ads_admin_page(): void {
    if (!current_user_can('manage_options')) {
        return;
    }
    $installation = crimfig_ads_installation();
    $messages = [
        'paired' => 'Connected. Verify website ownership next.',
        'refreshed' => 'Website and slot status refreshed.',
        'diagnostics' => 'Placement diagnostics refreshed.',
        'invalid_slot' => 'Select an available slot and try again.',
        'disconnected' => 'This WordPress installation was disconnected.',
        'unauthorized' => 'The pairing code or connection is invalid.',
        'unavailable' => 'CRIMFIG could not confirm the request. Please try again.',
        'invalid' => 'Enter a valid pairing code.',
    ];
    $result = isset($_GET['crimfig_result']) && is_string($_GET['crimfig_result'])
        ? sanitize_key(wp_unslash($_GET['crimfig_result'])) : '';
    ?>
    <div class="wrap">
        <h1>CRIMFIG Ads</h1>
        <?php if (isset($messages[$result])) : ?>
            <p role="status"><?php echo esc_html($messages[$result]); ?></p>
        <?php endif; ?>
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
            <input type="hidden" name="action" value="crimfig_ads_installation">
            <?php wp_nonce_field('crimfig_ads_installation'); ?>
            <?php if (empty($installation['connectionToken'])) : ?>
                <p>In CRIMFIG, open Publisher Hub → Websites &amp; Ad Slots and generate a pairing code for this site. Pairing sends this site's public URL to CRIMFIG.</p>
                <label for="crimfig-pairing-code">Pairing code</label>
                <input id="crimfig-pairing-code" name="crimfig_pairing_code" type="text" autocomplete="off" required>
                <button class="button button-primary" name="crimfig_operation" value="pair">Connect website</button>
            <?php else : ?>
                <p>Connected website: <?php echo esc_html($installation['domain']); ?></p>
                <p>Ownership: <?php echo esc_html($installation['verificationStatus'] ?? 'pending'); ?></p>
                <p>Website approval: <?php echo esc_html($installation['policyStatus'] ?? 'pending'); ?></p>
                <p><a href="<?php echo esc_url('https://ads.crimfig.com/publisher/websites/' . rawurlencode($installation['websiteId'])); ?>">Open website reporting in CRIMFIG</a></p>
                <p>Verify ownership after your public homepage shows the verification tag. Clear your page cache if verification fails.</p>
                <p>
                    <button class="button button-primary" name="crimfig_operation" value="verify">Verify ownership</button>
                    <button class="button" name="crimfig_operation" value="refresh">Refresh slots and status</button>
                </p>
                <h2>Ad slots</h2>
                <p>Create slots in CRIMFIG, refresh this list, then select a slot in the CRIMFIG Ad Slot block or paste its shortcode.</p>
                <ul>
                    <?php foreach (($installation['slots'] ?? []) as $slot) : ?>
                        <li><?php echo esc_html($slot['name']); ?> · <?php echo esc_html($slot['installationStatus']); ?>
                            <code><?php echo esc_html('[crimfig_ad slot="' . $slot['tag'] . '"]'); ?></code></li>
                    <?php endforeach; ?>
                </ul>
                <?php if (!empty($installation['slots'])) : ?>
                    <label for="crimfig-diagnostic-slot">Slot to check</label>
                    <select id="crimfig-diagnostic-slot" name="crimfig_diagnostic_slot">
                        <?php foreach ($installation['slots'] as $slot) : ?>
                            <?php if (!empty($slot['id'])) : ?>
                                <option value="<?php echo esc_attr($slot['id']); ?>" <?php selected($installation['diagnostic']['slotId'] ?? '', $slot['id']); ?>>
                                    <?php echo esc_html($slot['name']); ?>
                                </option>
                            <?php endif; ?>
                        <?php endforeach; ?>
                    </select>
                    <button class="button" name="crimfig_operation" value="diagnostics">Check placement</button>
                    <?php if (isset($installation['diagnostic'])) : ?>
                        <?php $check = $installation['diagnostic']; ?>
                        <h3>Latest placement check for <?php echo esc_html($check['slotName'] ?? 'selected slot'); ?></h3>
                        <p><?php echo esc_html(wp_date(get_option('date_format') . ' ' . get_option('time_format'), $check['checkedAt'])); ?></p>
                        <ul>
                            <li>Installation status: <?php echo esc_html($check['data']['installationStatus']); ?></li>
                            <li>Ad served: <?php echo empty($check['data']['deliveryObserved']) ? 'No delivery observed yet' : 'Delivery observed'; ?></li>
                            <li>First valid viewable impression on paid inventory:
                                <?php echo empty($check['data']['firstValidPaidImpressionAt']) ? 'None recorded yet' :
                                    esc_html(wp_date(get_option('date_format') . ' ' . get_option('time_format'), strtotime($check['data']['firstValidPaidImpressionAt']))); ?></li>
                        </ul>
                        <p>Delivery and impressions cover this slot since pairing, including any manual embeds that use it. Viewable impressions are separate from earnings and billing.</p>
                    <?php endif; ?>
                <?php endif; ?>
                <details>
                    <summary>Disconnect WordPress</summary>
                    <p>This removes the connection and stops plugin placements on pages regenerated after disconnect. Purge page and CDN caches afterward.</p>
                    <button class="button" name="crimfig_operation" value="disconnect">Disconnect this website</button>
                </details>
            <?php endif; ?>
        </form>
    </div>
    <?php
}

add_action('admin_menu', static function (): void {
    add_options_page('CRIMFIG Ads', 'CRIMFIG Ads', 'manage_options', 'crimfig-ads', 'crimfig_ads_admin_page');
});

add_action('wp_head', static function (): void {
    $token = crimfig_ads_installation()['verificationToken'] ?? '';
    if ($token !== '') {
        printf('<meta name="crimfig-site-verification" content="%s">' . "\n", esc_attr($token));
    }
});

function crimfig_ads_render_slot(string $tag): string {
    if (!preg_match('/\Acf-slot-[a-z0-9-]{1,56}\z/', $tag) || is_admin() || is_preview() || is_feed() || (defined('REST_REQUEST') && REST_REQUEST)) {
        return '';
    }
    $installation = crimfig_ads_installation();
    foreach (($installation['slots'] ?? []) as $slot) {
        if (($slot['tag'] ?? '') !== $tag) {
            continue;
        }
        wp_enqueue_script('crimfig-ads-sdk');
        $format = $slot['format'] ?? 'banner';
        return sprintf(
            '<ins class="crimfig-pub-slot" style="display:block;min-height:0;" data-cf-height="%d" data-cf-consent="unknown" data-cf-api-base="%s" data-ad-slot="%s" data-ad-format="%s" data-full-width-responsive="%s"></ins>',
            $slot['height'] ?? ($format === 'general' ? 0 : 90),
            esc_attr(CRIMFIG_ADS_API_ORIGIN),
            esc_attr($tag),
            esc_attr($format),
            empty($slot['responsive']) ? 'false' : 'true'
        );
    }
    return '';
}

add_action('init', static function (): void {
    wp_register_script('crimfig-ads-sdk', CRIMFIG_ADS_API_ORIGIN . '/api/v1/delivery/embed.js', [], null, ['in_footer' => true, 'strategy' => 'async']);
    wp_register_script('crimfig-ads-block', plugins_url('block.js', __FILE__), ['wp-blocks', 'wp-components', 'wp-element', 'wp-block-editor'], '0.1.4', true);
    register_block_type(__DIR__, [
        'render_callback' => static function (array $attributes): string {
            return empty($attributes['paused']) ? crimfig_ads_render_slot($attributes['slot'] ?? '') : '';
        },
    ]);
    add_shortcode('crimfig_ad', static function ($attributes): string {
        return crimfig_ads_render_slot((string) ($attributes['slot'] ?? ''));
    });
});

add_action('enqueue_block_editor_assets', static function (): void {
    $choices = [];
    foreach ((crimfig_ads_installation()['slots'] ?? []) as $slot) {
        $choices[] = ['label' => $slot['name'], 'value' => $slot['tag']];
    }
    wp_add_inline_script('crimfig-ads-block', 'window.crimfigAdsSlots = ' . wp_json_encode($choices, JSON_HEX_TAG | JSON_HEX_AMP) . ';', 'before');
});

add_filter('script_loader_tag', static function ($tag, $handle) {
    if ($handle === 'crimfig-ads-sdk') {
        return str_replace('<script ', '<script crossorigin="anonymous" ', $tag);
    }
    return $tag;
}, 10, 2);
