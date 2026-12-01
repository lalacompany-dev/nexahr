<?php
/**
 * app/manifest.php — PWA Manifest
 */
declare(strict_types=1);
require_once __DIR__ . '/config.php';
header('Content-Type: application/manifest+json; charset=UTF-8');
echo json_encode([
    'name' => firma_emri() . ' — Flota',
    'short_name' => 'Flota',
    'start_url' => 'index.php',
    'display' => 'standalone',
    'background_color' => '#0f172a',
    'theme_color' => firma_ngjyra(),
    'icons' => [
        ['src' => 'ikona.php?s=192', 'sizes' => '192x192', 'type' => 'image/svg+xml'],
        ['src' => 'ikona.php?s=512', 'sizes' => '512x512', 'type' => 'image/svg+xml'],
    ],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
