<?php
/**
 * app/sw.php — Service Worker minimal për PWA (pa cache agresiv te POST/PHP dinamik)
 */
declare(strict_types=1);
header('Content-Type: application/javascript; charset=UTF-8');
?>
self.addEventListener('install', function (e) {
    self.skipWaiting();
});
self.addEventListener('activate', function (e) {
    e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function () {
    // Mos cache-o përgjigjet dinamike PHP
});
