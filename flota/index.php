<?php
/**
 * index.php — Hyrja e platformës (ose e klientit nëse është në modalitet standalone)
 */
declare(strict_types=1);

if (is_file(__DIR__ . '/config.php') && !is_dir(__DIR__ . '/platform')) {
    header('Location: app/index.php', true, 302);
    exit;
}

if (is_dir(__DIR__ . '/platform')) {
    if (!is_file(__DIR__ . '/core/saas-config.php')) {
        if (is_dir(__DIR__ . '/install')) {
            header('Location: install/index.php', true, 302);
            exit;
        }
        http_response_code(503);
        echo 'Platforma nuk është konfiguruar. Hap install/';
        exit;
    }
    header('Location: platform/hyrje.php', true, 302);
    exit;
}

header('Location: instalo-shpejt.php', true, 302);
exit;
