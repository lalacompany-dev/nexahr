<?php
/**
 * app/aktivizo.php — Faqe ndërmjetëse aktivizimi
 */
declare(strict_types=1);
require_once __DIR__ . '/config.php';
$lic = licence_kontrollo();
if ($lic['ok']) {
    header('Location: index.php', true, 302);
    exit;
}
header('Location: licenca.php', true, 302);
exit;
