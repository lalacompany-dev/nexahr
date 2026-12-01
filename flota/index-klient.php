<?php
/**
 * index.php (klienti) — Kontrollon instalimin dhe ridrejton te aplikacioni.
 */
declare(strict_types=1);

if (!is_file(__DIR__ . '/config.php')) {
    header('Location: instalo-shpejt.php', true, 302);
    exit;
}
require_once __DIR__ . '/config.php';
if (!defined('DB_NAME') || DB_NAME === '') {
    header('Location: instalo-shpejt.php', true, 302);
    exit;
}
header('Location: app/index.php', true, 302);
exit;
