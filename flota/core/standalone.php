<?php
/**
 * core/standalone.php — BËRTHAMA NJË-KLIENT (vetëm klienti)
 * E pavarur nga platforma; verifikon licencën LOKALISHT.
 */
declare(strict_types=1);

require_once __DIR__ . '/licence.php';
require_once __DIR__ . '/posta.php';

if (!defined('FLOTA_ROOT')) {
    define('FLOTA_ROOT', dirname(__DIR__));
}
if (!defined('FLOTA_MODE')) {
    define('FLOTA_MODE', 'standalone');
}

// Ngarko config.php të klientit nëse ekziston
$clientConfig = FLOTA_ROOT . '/config.php';
if (is_file($clientConfig)) {
    require_once $clientConfig;
    // Riparo core/instaluar.lock nëse config.php ka DB_NAME (§7)
    if (defined('DB_NAME') && DB_NAME !== '' && !is_file(__DIR__ . '/instaluar.lock')) {
        @file_put_contents(__DIR__ . '/instaluar.lock', date('c') . "\n");
    }
} elseif (is_file(FLOTA_ROOT . '/config-standalone.php')) {
    require_once FLOTA_ROOT . '/config-standalone.php';
}

if (!function_exists('sesioni_fillo')) {
    function sesioni_fillo(): void {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        // Prefiks unik sesioni për InfinityFree (§1.5)
        $prefix = 'FLOTASID_' . substr(md5(FLOTA_ROOT), 0, 10);
        session_name($prefix);
        $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure' => $secure,
        ]);
        @session_start();
    }

    function h(?string $s): string {
        return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    function flota_konfiguruar(): bool {
        return defined('DB_NAME') && DB_NAME !== '' && defined('DB_HOST') && DB_HOST !== '';
    }

    function db(): PDO {
        static $pdo = null;
        if ($pdo instanceof PDO) {
            return $pdo;
        }
        if (!flota_konfiguruar()) {
            throw new RuntimeException('Sistemi nuk është konfiguruar ende. Hap instalo-shpejt.php');
        }
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 5,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        $sock = defined('DB_SOCKET') ? (string)DB_SOCKET : '';
        if ($sock !== '') {
            $dsn = 'mysql:unix_socket=' . $sock . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        } else {
            $port = defined('DB_PORT') && (int)DB_PORT > 0 ? (int)DB_PORT : 3306;
            $dsn = 'mysql:host=' . DB_HOST . ';port=' . $port . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        }
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $opts);
        return $pdo;
    }

    function csrf_token(): string {
        sesioni_fillo();
        if (empty($_SESSION['_csrf'])) {
            $_SESSION['_csrf'] = bin2hex(random_bytes(24));
        }
        return $_SESSION['_csrf'];
    }

    function csrf_verifiko(?string $token = null): bool {
        sesioni_fillo();
        $t = $token ?? ($_POST['_csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        return is_string($t) && $t !== '' && !empty($_SESSION['_csrf']) && hash_equals($_SESSION['_csrf'], $t);
    }

    function flash_vendos(string $tipi, string $mesazhi): void {
        sesioni_fillo();
        $_SESSION['_flash'] = ['tipi' => $tipi, 'mesazhi' => $mesazhi];
    }

    function flash_merr(): ?array {
        sesioni_fillo();
        if (empty($_SESSION['_flash'])) {
            return null;
        }
        $f = $_SESSION['_flash'];
        unset($_SESSION['_flash']);
        return $f;
    }

    function licence_detaje(): array {
        static $cache = null;
        if ($cache === null) {
            $cache = licence_kontrollo();
        }
        return $cache;
    }

    function kerko_licence(): array {
        $lic = licence_detaje();
        if (!$lic['ok']) {
            $target = (basename(dirname($_SERVER['SCRIPT_NAME'] ?? '')) === 'app') ? 'licenca.php' : 'app/licenca.php';
            header('Location: ' . $target, true, 302);
            exit;
        }
        return $lic;
    }

    function perdorues_aktual(): ?array {
        sesioni_fillo();
        return $_SESSION['flota_user'] ?? null;
    }

    function kerko_hyrje(): array {
        if (!flota_konfiguruar()) {
            $target = (basename(dirname($_SERVER['SCRIPT_NAME'] ?? '')) === 'app') ? '../instalo-shpejt.php' : 'instalo-shpejt.php';
            header('Location: ' . $target, true, 302);
            exit;
        }
        kerko_licence();
        $u = perdorues_aktual();
        if (!$u) {
            $target = (basename(dirname($_SERVER['SCRIPT_NAME'] ?? '')) === 'app') ? 'hyrje.php' : 'app/hyrje.php';
            header('Location: ' . $target, true, 302);
            exit;
        }
        return $u;
    }

    function ka_leje(array $roleTeLejuara): bool {
        $u = perdorues_aktual();
        if (!$u) return false;
        if (($u['roli'] ?? '') === 'pronar') return true;
        return in_array($u['roli'] ?? 'perdorues', $roleTeLejuara, true);
    }

    function cilesim_merr(string $celes, string $default = ''): string {
        static $cache = null;
        if ($cache === null) {
            $cache = [];
            try {
                if (flota_konfiguruar()) {
                    foreach (db()->query('SELECT celes, vlera FROM cilesime')->fetchAll() as $r) {
                        $cache[$r['celes']] = (string)$r['vlera'];
                    }
                }
            } catch (Throwable $e) {
                // injoro para instalimit
            }
        }
        return array_key_exists($celes, $cache) ? $cache[$celes] : $default;
    }

    function cilesim_ruaj(string $celes, string $vlera): void {
        $st = db()->prepare('INSERT INTO cilesime (celes, vlera) VALUES (?, ?) ON DUPLICATE KEY UPDATE vlera = VALUES(vlera)');
        $st->execute([$celes, $vlera]);
    }

    function audit_shto(string $veprimi, string $tabela = '', ?int $rekordId = null, string $detaje = ''): void {
        try {
            $u = perdorues_aktual();
            $st = db()->prepare('INSERT INTO audit_vendor (perdorues_id, perdorues_emri, veprimi, tabela, rekord_id, detaje, ip, krijuar_me) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())');
            $st->execute([
                $u['id'] ?? null,
                $u['emri'] ?? 'Sistemi',
                $veprimi,
                $tabela,
                $rekordId,
                $detaje,
                (string)($_SERVER['REMOTE_ADDR'] ?? ''),
            ]);
        } catch (Throwable $e) {
            // mos blloko veprimin nëse audit dështon
        }
    }

    function firma_emri(): string {
        $emri = cilesim_merr('firma_emri', '');
        if ($emri !== '') return $emri;
        $lic = licence_detaje();
        if (!empty($lic['data']['firma'])) return (string)$lic['data']['firma'];
        return 'Menaxhimi i Flotës';
    }

    function firma_ngjyra(): string {
        return cilesim_merr('ngjyra_kryesore', '#1e40af') ?: '#1e40af';
    }

    function firma_theks(): string {
        return cilesim_merr('ngjyra_theks', '#0ea5e9') ?: '#0ea5e9';
    }

    function format_data(?string $d): string {
        if (!$d || $d === '0000-00-00') return '—';
        $ts = strtotime($d);
        return $ts ? date('d.m.Y', $ts) : $d;
    }

    function format_leke($n): string {
        return number_format((float)$n, 2, '.', ',') . ' ' . cilesim_merr('monedha', 'ALL');
    }

    function dite_deri(?string $d): ?int {
        if (!$d || $d === '0000-00-00') return null;
        $t1 = strtotime(date('Y-m-d'));
        $t2 = strtotime(substr($d, 0, 10));
        if ($t2 === false) return null;
        return (int)round(($t2 - $t1) / 86400);
    }

    function smtp_konfig_nga_db(): array {
        return [
            'host' => cilesim_merr('smtp_host', ''),
            'port' => (int)cilesim_merr('smtp_port', '587'),
            'user' => cilesim_merr('smtp_user', ''),
            'pass' => cilesim_merr('smtp_pass', ''),
            'nga_email' => cilesim_merr('smtp_nga_email', ''),
            'nga_emri' => cilesim_merr('smtp_nga_emri', firma_emri()),
            'enkriptim' => cilesim_merr('smtp_enkriptim', 'tls'),
        ];
    }

    function llogarit_skadencat(int $diteParaprak = 30, int $diteUrgjent = 7): array {
        $items = [];
        $pdo = db();
        foreach ($pdo->query('SELECT d.*, m.targa, m.marka, m.modeli FROM dokumente d JOIN mjete m ON m.id = d.mjet_id ORDER BY d.data_skadimit ASC')->fetchAll() as $r) {
            $dite = dite_deri($r['data_skadimit']);
            if ($dite !== null && $dite <= $diteParaprak) {
                $items[] = [
                    'tipi' => 'Dokument',
                    'emertimi' => $r['lloji'] . ($r['nr_dokumenti'] ? ' #' . $r['nr_dokumenti'] : ''),
                    'targa' => $r['targa'],
                    'mjet' => trim($r['marka'] . ' ' . $r['modeli']),
                    'data' => $r['data_skadimit'],
                    'dite' => $dite,
                    'urgjent' => $dite <= $diteUrgjent,
                ];
            }
        }
        foreach ($pdo->query('SELECT t.*, m.targa, m.marka, m.modeli FROM taksa_kolaudime t JOIN mjete m ON m.id = t.mjet_id ORDER BY t.data_skadimit ASC')->fetchAll() as $r) {
            $dite = dite_deri($r['data_skadimit']);
            if ($dite !== null && $dite <= $diteParaprak) {
                $items[] = [
                    'tipi' => 'Taksë/Kolaudim',
                    'emertimi' => $r['lloji'],
                    'targa' => $r['targa'],
                    'mjet' => trim($r['marka'] . ' ' . $r['modeli']),
                    'data' => $r['data_skadimit'],
                    'dite' => $dite,
                    'urgjent' => $dite <= $diteUrgjent,
                ];
            }
        }
        usort($items, fn($a, $b) => $a['dite'] <=> $b['dite']);
        return $items;
    }
}
