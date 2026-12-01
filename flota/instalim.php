<?php
/**
 * instalim.php — Instaluesi i plotë i klientit (port, socket, SMTP opsional)
 */
declare(strict_types=1);

$configPath = __DIR__ . '/config.php';
if (is_file($configPath)) {
    @include_once $configPath;
    if (defined('DB_NAME') && DB_NAME !== '') {
        if (is_dir(__DIR__ . '/core') && !is_file(__DIR__ . '/core/instaluar.lock')) {
            @file_put_contents(__DIR__ . '/core/instaluar.lock', date('c') . "\n");
        }
        header('Location: app/hyrje.php', true, 302);
        exit;
    }
}

$checks = [
    'PHP 8.1+' => version_compare(PHP_VERSION, '8.1.0', '>='),
    'PDO MySQL' => extension_loaded('pdo_mysql'),
    'OpenSSL' => extension_loaded('openssl'),
    'E shkruajtshme (rrënja)' => is_writable(__DIR__),
];

$gabim = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $dbHost = trim((string)($_POST['db_host'] ?? ''));
    $dbPort = (int)($_POST['db_port'] ?? 3306);
    $dbSocket = trim((string)($_POST['db_socket'] ?? ''));
    $dbName = trim((string)($_POST['db_name'] ?? ''));
    $dbUser = trim((string)($_POST['db_user'] ?? ''));
    $dbPass = (string)($_POST['db_pass'] ?? '');
    $firma = trim((string)($_POST['firma'] ?? ''));
    $monedha = trim((string)($_POST['monedha'] ?? 'ALL')) ?: 'ALL';
    $adminEmri = trim((string)($_POST['admin_emri'] ?? 'Administrator'));
    $adminEmail = trim((string)($_POST['admin_email'] ?? ''));
    $adminPass = (string)($_POST['admin_fjalekalim'] ?? '');
    $aktivizimUrl = trim((string)($_POST['aktivizim_url'] ?? ''));

    if (($dbHost === '' && $dbSocket === '') || $dbName === '' || $dbUser === '') {
        $gabim = 'Plotësoni të dhënat e databazës.';
    } elseif ($firma === '' || !filter_var($adminEmail, FILTER_VALIDATE_EMAIL) || strlen($adminPass) < 6) {
        $gabim = 'Kontrolloni firmën, emailin dhe fjalëkalimin (min 6 karaktere).';
    } else {
        try {
            $dsn = $dbSocket !== ''
                ? 'mysql:unix_socket=' . $dbSocket . ';dbname=' . $dbName . ';charset=utf8mb4'
                : 'mysql:host=' . $dbHost . ';port=' . ($dbPort ?: 3306) . ';dbname=' . $dbName . ';charset=utf8mb4';
            $pdo = new PDO($dsn, $dbUser, $dbPass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 6,
            ]);
            $schemaFile = __DIR__ . '/core/schema-klient.sql';
            if (!is_file($schemaFile)) $schemaFile = __DIR__ . '/templates/schema-app.sql';
            $sql = (string)file_get_contents($schemaFile);
            $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
            foreach (array_filter(array_map('trim', explode(';', $sql))) as $st) {
                if ($st === '') continue;
                $pdo->exec($st);
            }
            $stU = $pdo->prepare('INSERT INTO perdorues (emri, email, fjalekalim_hash, roli, aktiv) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE emri = VALUES(emri), fjalekalim_hash = VALUES(fjalekalim_hash), roli = VALUES(roli), aktiv = 1');
            $stU->execute([$adminEmri ?: 'Administrator', $adminEmail, password_hash($adminPass, PASSWORD_DEFAULT), 'pronar']);

            $stC = $pdo->prepare('INSERT INTO cilesime (celes, vlera) VALUES (?, ?) ON DUPLICATE KEY UPDATE vlera = VALUES(vlera)');
            $stC->execute(['firma_emri', $firma]);
            $stC->execute(['monedha', $monedha]);
            $stC->execute(['dite_paraprak', '30']);
            $stC->execute(['dite_urgjent', '7']);

            $cfgPhp = "<?php\n"
                . "define('DB_HOST', " . var_export($dbHost, true) . ");\n"
                . "define('DB_PORT', " . ($dbPort ?: 3306) . ");\n"
                . "define('DB_NAME', " . var_export($dbName, true) . ");\n"
                . "define('DB_USER', " . var_export($dbUser, true) . ");\n"
                . "define('DB_PASS', " . var_export($dbPass, true) . ");\n"
                . "define('DB_SOCKET', " . var_export($dbSocket, true) . ");\n"
                . "define('AKTIVIZIM_URL', " . var_export($aktivizimUrl, true) . ");\n";
            if (file_put_contents($configPath, $cfgPhp) === false) {
                throw new RuntimeException('Nuk u shkrua config.php');
            }
            @chmod($configPath, 0640);
            @file_put_contents(__DIR__ . '/core/instaluar.lock', date('c') . "\n");
            header('Location: app/licenca.php', true, 303);
            exit;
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
<title>Instalimi i Plotë — Sistemi i Flotës</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a;padding:24px}
.wrap{max-width:640px;margin:16px auto;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(15,23,42,.08);padding:28px;border:1px solid #e2e8f0}
h1{margin:0 0 6px;font-size:22px;color:#1e3a8a}
.checks{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 18px}
.chk{padding:8px 10px;border-radius:8px;font-size:13px;border:1px solid #e2e8f0}
.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.bad{background:#fef2f2;border-color:#fecaca;color:#991b1b}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}
input,select{width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:12px;border-radius:8px;margin-bottom:14px;font-size:14px}
button{width:100%;margin-top:20px;padding:12px;border:0;border-radius:10px;background:#1e40af;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
</style>
</head>
<body>
<div class="wrap">
    <h1>Instalimi i Plotë i Flotës</h1>
    <div class="checks">
        <?php foreach ($checks as $label => $pass): ?>
            <div class="chk <?= $pass ? 'ok' : 'bad' ?>"><?= $pass ? '✓' : '✕' ?> <?= htmlspecialchars($label, ENT_QUOTES, 'UTF-8') ?></div>
        <?php endforeach; ?>
    </div>
    <?php if ($gabim !== ''): ?><div class="err"><?= htmlspecialchars($gabim, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
    <form method="post">
        <div class="grid">
            <div><label>Serveri DB</label><input name="db_host" required value="<?= htmlspecialchars((string)($_POST['db_host'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Porti DB</label><input name="db_port" type="number" value="<?= htmlspecialchars((string)($_POST['db_port'] ?? '3306'), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Emri i DB</label><input name="db_name" required value="<?= htmlspecialchars((string)($_POST['db_name'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Përdoruesi DB</label><input name="db_user" required value="<?= htmlspecialchars((string)($_POST['db_user'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Fjalëkalimi DB</label><input name="db_pass" type="password"></div>
            <div><label>Unix Socket (opsionale)</label><input name="db_socket" value="<?= htmlspecialchars((string)($_POST['db_socket'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
        </div>
        <div class="grid">
            <div><label>Emri i firmës</label><input name="firma" required value="<?= htmlspecialchars((string)($_POST['firma'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Monedha</label><select name="monedha"><option value="ALL">ALL (Lek)</option><option value="EUR">EUR (€)</option><option value="USD">USD ($)</option></select></div>
            <div><label>Emri i administratorit</label><input name="admin_emri" value="<?= htmlspecialchars((string)($_POST['admin_emri'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
            <div><label>Email i administratorit</label><input name="admin_email" type="email" required value="<?= htmlspecialchars((string)($_POST['admin_email'] ?? ''), ENT_QUOTES, 'UTF-8') ?>"></div>
        </div>
        <label>Fjalëkalimi i administratorit</label>
        <input name="admin_fjalekalim" type="password" required minlength="6">
        <label>URL e API-t të aktivizimit (opsionale — zakonisht lihet bosh)</label>
        <input name="aktivizim_url" value="<?= htmlspecialchars((string)($_POST['aktivizim_url'] ?? ''), ENT_QUOTES, 'UTF-8') ?>" placeholder="https://platforma.shembull.com/api/aktivizo.php">
        <button type="submit">Instalo dhe vazhdo te licenca</button>
    </form>
</div>
</body>
</html>
