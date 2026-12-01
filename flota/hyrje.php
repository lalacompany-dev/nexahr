<?php
declare(strict_types=1);
if (is_dir(__DIR__ . '/platform') && is_file(__DIR__ . '/core/saas-config.php') && !is_file(__DIR__ . '/config.php')) {
    header('Location: platform/hyrje.php', true, 302);
    exit;
}
header('Location: app/hyrje.php', true, 302);
exit;
