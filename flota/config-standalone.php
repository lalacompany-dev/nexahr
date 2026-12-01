<?php
/**
 * config-standalone.php — Konfigurim i paracaktuar para instalimit (pa DB).
 * Kur ekziston config.php me DB_NAME, ai ka përparësi.
 */
if (!defined('FLOTA_MODE')) {
    define('FLOTA_MODE', 'standalone');
}
if (!defined('AKTIVIZIM_URL')) {
    define('AKTIVIZIM_URL', '');
}
