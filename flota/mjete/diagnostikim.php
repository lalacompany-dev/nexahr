<?php
/**
 * mjete/diagnostikim.php — Kontroll i shpejtë i instalimit (NUK futet në ZIP-in e klientit)
 */
declare(strict_types=1);

$root = dirname(__DIR__);
require_once $root . '/core/licence.php';

$checks = [
    'PHP >= 8.1' => version_compare(PHP_VERSION, '8.1.0', '>=') ? 'OK (' . PHP_VERSION . ')' : 'GABIM (' . PHP_VERSION . ')',
    'OpenSSL' => extension_loaded('openssl') ? 'OK' : 'MUNGON',
    'PDO MySQL' => extension_loaded('pdo_mysql') ? 'OK' : 'MUNGON',
    'app/index.php' => is_file($root . '/app/index.php') ? 'OK' : 'MUNGON',
    'app/hyrje.php' => is_file($root . '/app/hyrje.php') ? 'OK' : 'MUNGON',
    'app/licenca.php' => is_file($root . '/app/licenca.php') ? 'OK' : 'MUNGON',
    'core/standalone.php' => is_file($root . '/core/standalone.php') ? 'OK' : 'MUNGON',
    'core/licenca-publik.pem' => is_file($root . '/core/licenca-publik.pem') ? 'OK' : 'MUNGON',
    'config.php (klienti)' => is_file($root . '/config.php') ? 'Ekziston' : 'Jo (i painstaluar si klient)',
    'core/saas-config.php (platforma)' => is_file($root . '/core/saas-config.php') ? 'Ekziston' : 'Jo (i painstaluar si platformë)',
    'licence/licenca.key' => is_file($root . '/licence/licenca.key') ? 'Ekziston (' . filesize($root . '/licence/licenca.key') . ' b)' : 'Mungon',
];
$lic = licence_kontrollo();
header('Content-Type: text/plain; charset=UTF-8');
echo "DIAGNOSTIKIMI I SISTEMIT TË FLOTËS\n=================================\n";
foreach ($checks as $k => $v) {
    echo str_pad($k, 36) . ": $v\n";
}
echo "\nLicenca ok: " . ($lic['ok'] ? 'PO' : 'JO') . "\n";
if (!$lic['ok']) echo "Arsye: " . $lic['arsye'] . "\n";
