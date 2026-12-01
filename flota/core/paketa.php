<?php
/**
 * core/paketa.php — GJENERUESI I ZIP-it të klientit (§2.2 dhe §5.2)
 * Vetëm te platforma; NUK përfshihet në ZIP-in e klientit.
 */
declare(strict_types=1);

require_once __DIR__ . '/zip.php';
require_once __DIR__ . '/licence.php';

if (!function_exists('paketa_krijo')) {
    /**
     * Gjeneron paketën ZIP të klientit + kodin e aktivizimit.
     * @return array{ok:bool, arsye:string, zip_path:string, zip_emri:string, kodi:string, metoda:string}
     */
    function paketa_krijo(PDO $pdo, array $company): array {
        $root = dirname(__DIR__);
        $slug = preg_replace('/[^a-z0-9\-_]/i', '-', (string)($company['slug'] ?? 'klient')) ?: 'klient';
        $firma = (string)($company['firma'] ?? $slug);
        $domain = strtolower(trim((string)($company['domain_kryesor'] ?? '')));
        $plan = (string)($company['plan'] ?? 'basic');
        $skadon = (string)($company['data_skadimit'] ?? date('Y-m-d', strtotime('+1 year')));

        // Llogarit ditët dhe limitin e mjeteve sipas planit
        $dite = max(1, (int)round((strtotime($skadon) - strtotime(date('Y-m-d'))) / 86400));
        $mjeteMap = ['basic' => 15, 'pro' => 75, 'enterprise' => 500];
        $mjete = $mjeteMap[$plan] ?? 50;
        try {
            $stP = $pdo->prepare('SELECT max_mjete FROM plans WHERE kodi = ? LIMIT 1');
            $stP->execute([$plan]);
            $pr = $stP->fetch(PDO::FETCH_ASSOC);
            if ($pr && (int)$pr['max_mjete'] > 0) {
                $mjete = (int)$pr['max_mjete'];
            }
        } catch (Throwable $e) {
        }

        // Kodi i aktivizimit (ripërdor kodin e lirë për të njëjtin domain)
        $kodi = aktivizim_krijo($pdo, (int)$company['id'], $domain, $dite, $mjete);
        $kodiFmt = $kodi !== '' ? aktivizim_formato($kodi) : '—';

        // Krijo skedarët dinamikë të përkohshëm: klienti.txt dhe README.txt
        // InfinityFree mund të ketë open_basedir te /tmp, ndaj provojmë edhe brenda licence/ (e bllokuar nga .htaccess)
        $rnd = bin2hex(random_bytes(5));
        $tmpDir = rtrim(sys_get_temp_dir(), '/\\') . '/flota_pkg_' . $rnd;
        if (!@mkdir($tmpDir, 0755, true) || !is_writable($tmpDir)) {
            $tmpDir = $root . '/licence/.tmp_pkg_' . $rnd;
            @mkdir($tmpDir, 0755, true);
        }

        $klientiTxt = "=============================================\n"
            . "PAKETA E KLIENTIT — SISTEMI I MENAXHIMIT TË FLOTËS\n"
            . "=============================================\n"
            . "Firma:            {$firma}\n"
            . "Domain:           {$domain}\n"
            . "Plani:            {$plan} (deri në {$mjete} mjete)\n"
            . "Skadimi:          {$skadon}\n"
            . "Kodi aktivizimit: {$kodiFmt}\n"
            . "Gjeneruar më:     " . date('d.m.Y H:i') . "\n\n"
            . "UDHËZIM I SHPEJTË:\n"
            . "1. Ngarko këtë ZIP në rrënjën e domainit ({$domain}) dhe bëj Extract.\n"
            . "2. Krijo një databazë MySQL në hosting.\n"
            . "3. Hap https://{$domain}/instalo-shpejt.php dhe plotëso 4 fushat e DB + adminin.\n"
            . "4. Hap app/licenca.php dhe ngarko skedarin {$slug}.key (ose licenca.key).\n"
            . "5. Hyr te app/hyrje.php dhe nis punën!\n";
        file_put_contents($tmpDir . '/klienti.txt', $klientiTxt);

        $readmeTxt = "SISTEMI I MENAXHIMIT TË FLOTËS — UDHËZUES INSTALIMI\n"
            . "=====================================================\n\n"
            . "KËRKESAT:\n"
            . "- PHP 8.1+ me OpenSSL dhe PDO_MySQL\n"
            . "- MySQL 8 / MariaDB 10.4+\n\n"
            . "INSTALIMI:\n"
            . "1. Shpërndaj (Extract) të gjithë skedarët e këtij ZIP-i në htdocs/.\n"
            . "   Duhet të shohësh: app/, core/, templates/, instalim.php, instalo-shpejt.php.\n"
            . "2. Hap /instalo-shpejt.php në shfletues.\n"
            . "   SHËNIM PËR INFINITYFREE: Serveri i DB është sqlXXX.infinityfree.com (JO localhost).\n"
            . "3. Pasi të instalohet, hap app/licenca.php dhe ngarko skedarin e licencës (.key).\n"
            . "   Verifikimi bëhet lokalisht me RSA-SHA256 pa telefonuar platformën.\n\n"
            . "SHËNIM I RËNDËSISHËM PËR HOSTET FALAS:\n"
            . "- Hostet falas (si InfinityFree) mund të fshijnë databazën pas mosaktivitetit të gjatë.\n"
            . "- Përdorni rregullisht menynë «Backup DB» brenda panelit për kopje sigurie.\n";
        file_put_contents($tmpDir . '/README.txt', $readmeTxt);

        $files = [];
        // Lista e rreptë e lejuar (§2.2) — kurrë platform/, install/, mjete/, celes-privat.pem, saas-config.php, bootstrap.php, paketa.php
        $bllokuarApp = ['licenca.key'];
        if (is_dir($root . '/app')) {
            $it = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($root . '/app', FilesystemIterator::SKIP_DOTS)
            );
            foreach ($it as $item) {
                if (!$item->isFile()) continue;
                $rel = str_replace('\\', '/', substr($item->getPathname(), strlen($root) + 1));
                $base = basename($rel);
                if (in_array($base, $bllokuarApp, true) || str_ends_with($base, '.pem') && $base !== 'licenca-publik.pem') {
                    continue;
                }
                $files[] = ['burim' => $item->getPathname(), 'emri' => $rel];
            }
        }

        // core/ — vetëm skedarët e klientit
        $coreAllowed = [
            'core/standalone.php',
            'core/licence.php',
            'core/zip.php',
            'core/posta.php',
            'core/schema-klient.sql',
            'core/licenca-publik.pem',
        ];
        foreach ($coreAllowed as $rel) {
            if (is_file($root . '/' . $rel)) {
                $files[] = ['burim' => $root . '/' . $rel, 'emri' => $rel];
            }
        }

        // templates/
        foreach (['templates/schema-app.sql', 'templates/config.php'] as $rel) {
            if (is_file($root . '/' . $rel)) {
                $files[] = ['burim' => $root . '/' . $rel, 'emri' => $rel];
            }
        }

        // Rrënja e klientit
        $rootAllowed = [
            'instalim.php' => 'instalim.php',
            'instalo-shpejt.php' => 'instalo-shpejt.php',
            'index-klient.php' => 'index.php',
            'config-standalone.php' => 'config-standalone.php',
            '.htaccess' => '.htaccess',
            'licence/.gitkeep' => 'licence/.gitkeep',
        ];
        foreach ($rootAllowed as $srcRel => $destRel) {
            if (is_file($root . '/' . $srcRel)) {
                $files[] = ['burim' => $root . '/' . $srcRel, 'emri' => $destRel];
            }
        }

        $files[] = ['burim' => $tmpDir . '/klienti.txt', 'emri' => 'klienti.txt'];
        $files[] = ['burim' => $tmpDir . '/README.txt', 'emri' => 'README.txt'];

        // Kontroll i fundit sigurie: asnjë celes-privat.pem ose skedar platforme
        foreach ($files as $f) {
            $e = $f['emri'];
            if (
                str_contains($e, 'celes-privat') ||
                str_starts_with($e, 'platform/') ||
                str_starts_with($e, 'install/') ||
                str_starts_with($e, 'mjete/') ||
                str_contains($e, 'saas-config.php') ||
                str_contains($e, 'bootstrap.php') ||
                str_contains($e, 'paketa.php')
            ) {
                zip_pastro($tmpDir);
                return ['ok' => false, 'arsye' => 'Gabim sigurie: skedar i ndaluar në paketë (' . $e . ').', 'zip_path' => '', 'zip_emri' => '', 'kodi' => '', 'metoda' => ''];
            }
        }

        $zipName = 'lala-' . $slug . '.zip';
        $zipPath = $tmpDir . '/' . $zipName;
        $res = zip_krijo($zipPath, $files);
        if (!$res['ok'] || !is_file($zipPath)) {
            zip_pastro($tmpDir);
            return ['ok' => false, 'arsye' => $res['arsye'] ?: 'Krijimi i ZIP dështoi.', 'zip_path' => '', 'zip_emri' => '', 'kodi' => '', 'metoda' => $res['metoda']];
        }

        return [
            'ok' => true,
            'arsye' => '',
            'zip_path' => $zipPath,
            'zip_emri' => $zipName,
            'tmp_dir' => $tmpDir,
            'kodi' => $kodiFmt,
            'metoda' => $res['metoda'],
        ];
    }
}
