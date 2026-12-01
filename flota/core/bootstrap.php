<?php
/**
 * core/bootstrap.php — BËRTHAMA E PLATFORMËS (vetëm platforma; NUK shkon te klienti)
 */
declare(strict_types=1);

require_once __DIR__ . '/licence.php';
require_once __DIR__ . '/posta.php';

if (!defined('FLOTA_ROOT')) {
    define('FLOTA_ROOT', dirname(__DIR__));
}
if (!defined('FLOTA_MODE')) {
    define('FLOTA_MODE', 'platform');
}

$saasConfig = __DIR__ . '/saas-config.php';
if (is_file($saasConfig)) {
    require_once $saasConfig;
}

if (!function_exists('plat_konfiguruar')) {
    function plat_konfiguruar(): bool {
        return defined('PLAT_DB_NAME') && PLAT_DB_NAME !== '' && defined('PLAT_DB_HOST') && PLAT_DB_HOST !== '';
    }

    function plat_sesioni_fillo(): void {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        session_name('PLATSID_' . substr(md5(FLOTA_ROOT), 0, 10));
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

    function plat_db(): PDO {
        static $pdo = null;
        if ($pdo instanceof PDO) {
            return $pdo;
        }
        if (!plat_konfiguruar()) {
            throw new RuntimeException('Platforma nuk është konfiguruar. Hap install/');
        }
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 5,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        $port = defined('PLAT_DB_PORT') && (int)PLAT_DB_PORT > 0 ? (int)PLAT_DB_PORT : 3306;
        $dsn = 'mysql:host=' . PLAT_DB_HOST . ';port=' . $port . ';dbname=' . PLAT_DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, PLAT_DB_USER, PLAT_DB_PASS, $opts);
        return $pdo;
    }

    function plat_csrf_token(): string {
        plat_sesioni_fillo();
        if (empty($_SESSION['_plat_csrf'])) {
            $_SESSION['_plat_csrf'] = bin2hex(random_bytes(24));
        }
        return $_SESSION['_plat_csrf'];
    }

    function plat_csrf_verifiko(?string $token = null): bool {
        plat_sesioni_fillo();
        $t = $token ?? ($_POST['_csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        return is_string($t) && $t !== '' && !empty($_SESSION['_plat_csrf']) && hash_equals($_SESSION['_plat_csrf'], $t);
    }

    function plat_admin_aktual(): ?array {
        plat_sesioni_fillo();
        return $_SESSION['plat_user'] ?? null;
    }

    function plat_kerko_hyrje(): array {
        if (!plat_konfiguruar()) {
            header('Location: ../install/index.php', true, 302);
            exit;
        }
        $u = plat_admin_aktual();
        if (!$u) {
            header('Location: hyrje.php', true, 302);
            exit;
        }
        return $u;
    }

    function plat_audit(string $veprimi, ?int $companyId = null, string $detaje = ''): void {
        try {
            $u = plat_admin_aktual();
            $st = plat_db()->prepare('INSERT INTO audit_log (user_id, user_email, veprimi, company_id, detaje, ip, krijuar_me) VALUES (?, ?, ?, ?, ?, ?, NOW())');
            $st->execute([
                $u['id'] ?? null,
                $u['email'] ?? 'Sistemi',
                $veprimi,
                $companyId,
                $detaje,
                (string)($_SERVER['REMOTE_ADDR'] ?? ''),
            ]);
        } catch (Throwable $e) {
            // mos ndalo
        }
    }

    function plat_cilesim_merr(string $celes, string $default = ''): string {
        static $cache = null;
        if ($cache === null) {
            $cache = [];
            try {
                if (plat_konfiguruar()) {
                    foreach (plat_db()->query('SELECT celes, vlera FROM cilesime_platforme')->fetchAll() as $r) {
                        $cache[$r['celes']] = (string)$r['vlera'];
                    }
                }
            } catch (Throwable $e) {
            }
        }
        return array_key_exists($celes, $cache) ? $cache[$celes] : $default;
    }

    function plat_cilesim_ruaj(string $celes, string $vlera): void {
        $st = plat_db()->prepare('INSERT INTO cilesime_platforme (celes, vlera) VALUES (?, ?) ON DUPLICATE KEY UPDATE vlera = VALUES(vlera)');
        $st->execute([$celes, $vlera]);
    }

    function plat_smtp_konfig(): array {
        return [
            'host' => plat_cilesim_merr('smtp_host', ''),
            'port' => (int)plat_cilesim_merr('smtp_port', '587'),
            'user' => plat_cilesim_merr('smtp_user', ''),
            'pass' => plat_cilesim_merr('smtp_pass', ''),
            'nga_email' => plat_cilesim_merr('smtp_nga_email', ''),
            'nga_emri' => plat_cilesim_merr('smtp_nga_emri', defined('PLAT_EMRI') ? PLAT_EMRI : 'Platforma Flota'),
            'enkriptim' => plat_cilesim_merr('smtp_enkriptim', 'tls'),
        ];
    }

    function plat_flash_vendos(string $tipi, string $mesazhi): void {
        plat_sesioni_fillo();
        $_SESSION['_plat_flash'] = ['tipi' => $tipi, 'mesazhi' => $mesazhi];
    }

    function plat_flash_merr(): ?array {
        plat_sesioni_fillo();
        if (empty($_SESSION['_plat_flash'])) return null;
        $f = $_SESSION['_plat_flash'];
        unset($_SESSION['_plat_flash']);
        return $f;
    }

    function slugify(string $s): string {
        $s = strtolower(trim($s));
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? $s;
        return trim($s, '-') ?: 'klient';
    }
}
