<?php

defined('WP_UNINSTALL_PLUGIN') || exit;

delete_option('crimfig_ads_installation');
wp_clear_scheduled_hook('crimfig_ads_refresh_installation');
