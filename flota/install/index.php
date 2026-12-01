<?php
/**
 * install/index.php — Instalimi i platformës (§5.1: hapi=instalo)
 * Shkruan core/saas-config.php (0640) + 10 tabela. Pas instalimit: FSHIJ DOSJEN /install/!
 */
declare(strict_types=1);

$root = dirname(__DIR__);
$saasCfg = $root . '/core/saas-config.php';
$jaInst = is_file($saasCfg) && is_file($root . '/core/instaluar.lock');

$gabim = '';
$sukses = false;

if ($_SERVER['REQUEST_METHOD'] === 'POST' && !$jaInst) {
    $menyra = trim((string)($_POST['menyra'] ?? 'standalone'));
    $dbHost = trim((string)($_POST['db_host'] ?? ''));
    $dbPort = (int)($_POST['db_port'] ?? 3306);
    $dbUser = trim((string)($_POST['db_user'] ?? ''));
    $dbPass = (string)($_POST['db_pass'] ?? '');
    $dbName = trim((string)($_POST['db_name'] ?? ''));
    $dbPref = trim((string)($_POST['db_pref'] ?? ''));
    $emri = trim((string)($_POST['emri'] ?? 'Platforma Flota'));
    $kontakt = trim((string)($_POST['kontakt'] ?? ''));
    $adminEmri = trim((string)($_POST['admin_emri'] ?? 'Administrator'));
    $adminEmail = trim((string)($_POST['admin_email'] ?? ''));
    $adminPass = (string)($_POST['admin_fjalekalim'] ?? '');

    if ($dbHost === '' || $dbUser === '' || $dbName === '') {
        $gabim = 'Plotësoni të dhënat e databazës.';
    } elseif (!filter_var($adminEmail, FILTER_VALIDATE_EMAIL) || strlen($adminPass) < 6) {
        $gabim = 'Vendosni një email të vlefshëm dhe fjalëkalim me të paktën 6 karaktere.';
    } else {
        try {
            $dsn = 'mysql:host=' . $dbHost . ';port=' . ($dbPort ?: 3306) . ';dbname=' . $dbName . ';charset=utf8mb4';
            $pdo = new PDO($dsn, $dbUser, $dbPass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 6,
            ]);
            $schemaFile = $root . '/platform/schema-platform.sql';
            if (!is_file($schemaFile)) {
                throw new RuntimeException('platform/schema-platform.sql mungon.');
            }
            $sql = (string)file_get_contents($schemaFile);
            $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
            foreach (array_filter(array_map('trim', explode(';', $sql))) as $st) {
                if ($st === '') continue;
                $pdo->exec($st);
            }

            $stU = $pdo->prepare('INSERT INTO users (emri, email, fjalekalim_hash, roli, aktiv) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE emri = VALUES(emri), fjalekalim_hash = VALUES(fjalekalim_hash), aktiv = 1');
            $stU->execute([$adminEmri ?: 'Administrator', $adminEmail, password_hash($adminPass, PASSWORD_DEFAULT), 'admin']);

            $stC = $pdo->prepare('INSERT INTO cilesime_platforme (celes, vlera) VALUES (?, ?) ON DUPLICATE KEY UPDATE vlera = VALUES(vlera)');
            $stC->execute(['platforma_emri', $emri]);
            $stC->execute(['platforma_kontakt', $kontakt]);
            $stC->execute(['platforma_menyra', $menyra]);

            $cfg = "<?php\n"
                . "// Kredencialet e platformës — gjeneruar nga install/\n"
                . "define('PLAT_MENYRA', " . var_export($menyra, true) . ");\n"
                . "define('PLAT_DB_HOST', " . var_export($dbHost, true) . ");\n"
                . "define('PLAT_DB_PORT', " . ($dbPort ?: 3306) . ");\n"
                . "define('PLAT_DB_USER', " . var_export($dbUser, true) . ");\n"
                . "define('PLAT_DB_PASS', " . var_export($dbPass, true) . ");\n"
                . "define('PLAT_DB_NAME', " . var_export($dbName, true) . ");\n"
                . "define('PLAT_DB_PREF', " . var_export($dbPref, true) . ");\n"
                . "define('PLAT_EMRI', " . var_export($emri, true) . ");\n"
                . "define('PLAT_KONTAKT', " . var_export($kontakt, true) . ");\n";

            if (file_put_contents($saasCfg, $cfg) === false) {
                throw new RuntimeException('Nuk mund të shkruhet core/saas-config.php.');
            }
            @chmod($saasCfg, 0640);
            @file_put_contents($root . '/core/instaluar.lock', date('c') . "\n");
            // Gjenero automatikisht çelësat RSA nëse licence/celes-privat.pem mungon
            if (is_file($root . '/core/licence.php')) {
                require_once $root . '/core/licence.php';
                celes_gjenero_nese_mungon($root);
            }
            $sukses = true;
        } catch (Throwable $e) {
            $gabim = 'Gabim: ' . $e->getMessage();
        }
    }
}
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instalimi i Platformës</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f172a;color:#0f172a;padding:24px}
.wrap{max-width:620px;margin:16px auto;background:#fff;border-radius:14px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.25)}
h1{margin:0 0 6px;font-size:22px;color:#1e3a8a}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}
input,select{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:12px;border-radius:8px;margin:12px 0;font-size:14px}
.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:14px;border-radius:8px;margin:12px 0;font-size:14px}
.ok{background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;padding:14px;border-radius:8px;margin:12px 0;font-size:14px}
button{width:100%;margin-top:20px;padding:12px;border:0;border-radius:10px;background:#1e40af;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.btn{display:inline-block;margin-top:12px;padding:10px 18px;background:#1e40af;color:#fff;border-radius:8px;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<div class="wrap">
    <h1>Instalimi i Platformës (Shitësi)</h1>
    <?php if ($jaInst): ?>
        <div class="warn">Platforma është e instaluar tashmë. <strong>FSHIJ DOSJEN /install/ menjëherë</strong> për siguri!</div>
        <a class="btn" href="../platform/hyrje.php">Hyr te Platforma</a>
    <?php elseif ($sukses): ?>
        <div class="ok">Platforma u instalua me sukses (10 tabela + <code>core/saas-config.php</code>)!</div>
        <div class="warn"><strong>E DETYRUESHME:</strong> Fshij dosjen <code>/install/</code> nga serveri përpara se të vazhdosh!</div>
        <a class="btn" href="../platform/hyrje.php">Vazhdo te /platform/hyrje.php</a>
    <?php else: ?>
        <?php if ($gabim !== ''): ?><div class="err"><?= htmlspecialchars($gabim, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
        <form method="post" action="?hapi=instalo">
            <label>Mënyra</label>
            <select name="menyra">
                <option value="standalone">Shpërndarje ZIP + Licenca (rekomanduar)</option>
                <option value="multi">Multi-klient</option>
            </select>
            <div class="grid">
                <div><label>DB Host</label><input name="db_host" required placeholder="sqlXXX.infinityfree.com (JO localhost)" value="<?= htmlspecialchars((string)($_POST['db_host'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>DB Port</label><input name="db_port" type="number" value="<?= htmlspecialchars((string)($_POST['db_port'] ?? '3306'), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>DB User</label><input name="db_user" required value="<?= htmlspecialchars((string)($_POST['db_user'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>DB Pass</label><input name="db_pass" type="password"></div>
                <div><label>DB Name</label><input name="db_name" required value="<?= htmlspecialchars((string)($_POST['db_name'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>DB Prefix (opsionale)</label><input name="db_pref" value="<?= htmlspecialchars((string)($_POST['db_pref'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>Emri i Platformës</label><input name="emri" required value="<?= htmlspecialchars((string)($_POST['emri'] ?? 'Lala Fleet Platform'), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>Kontakt (email/tel)</label><input name="kontakt" value="<?= htmlspecialchars((string)($_POST['kontakt'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>Admin Emri</label><input name="admin_emri" required value="<?= htmlspecialchars((string)($_POST['admin_emri'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
                <div><label>Admin Email</label><input name="admin_email" type="email" required value="<?= htmlspecialchars((string)($_POST['admin_email'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            </div>
            <label>Admin Fjalëkalim</label>
            <input name="admin_fjalekalim" type="password" required minlength="6">
            <button type="submit">Instalo Platformën</button>
        </form>
    <?php endif; ?>
</div>
</body>
</html>
