<?php
/**
 * app/config.php — URA drejt core/standalone.php ose core/bootstrap.php (§2.1 & §7)
 */
declare(strict_types=1);

$coreDir = dirname(__DIR__) . '/core';
$standalone = $coreDir . '/standalone.php';
$bootstrap  = $coreDir . '/bootstrap.php';

if (is_file($standalone) && (is_file(dirname(__DIR__) . '/config.php') || !is_file($bootstrap) || !is_file($coreDir . '/saas-config.php'))) {
    require_once $standalone;
} elseif (is_file($bootstrap)) {
    require_once $bootstrap;
    // Nëse app/ hapet në kontekstin e platformës, ngarko gjithashtu ndihmësit e standalone
    if (is_file($standalone)) {
        require_once $standalone;
    }
} elseif (is_file($standalone)) {
    require_once $standalone;
} else {
    http_response_code(500);
    echo 'Gabim konfigurimi: core/standalone.php mungon.';
    exit;
}
