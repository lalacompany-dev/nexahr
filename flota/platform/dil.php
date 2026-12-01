<?php
/**
 * platform/dil.php — Dalja nga platforma
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
plat_sesioni_fillo();
if (plat_admin_aktual()) {
    plat_audit('dalje_platforme', null, 'Dalje admin');
}
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'] ?? '', (bool)$p['secure'], (bool)$p['httponly']);
}
session_destroy();
header('Location: hyrje.php', true, 302);
exit;
