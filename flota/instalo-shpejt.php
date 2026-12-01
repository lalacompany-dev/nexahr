<?php
/**
 * instalo-shpejt.php — Instalues i shpejtë 4-fushësh i klientit (§5.3, §6, §7)
 * Mjafton config.php me DB_NAME që të ridrejtojë te app/hyrje.php (.lock riparohet vetë).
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

$gabim = '';
$vals = [
    'db_host' => '',
    'db_name' => '',
    'db_user' => '',
    'db_pass' => '',
    'firma' => '',
    'admin_emri' => '',
    'admin_email' => '',
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    foreach ($vals as $k => $_) {
        $vals[$k] = trim((string)($_POST[$k] ?? ''));
    }
    $adminPass = (string)($_POST['admin_fjalekalim'] ?? '');

    if ($vals['db_host'] === '' || $vals['db_name'] === '' || $vals['db_user'] === '') {
        $gabim = 'Plotësoni të gjitha fushat e databazës (Serveri, Emri DB, Përdoruesi).';
    } elseif ($vals['firma'] === '' || $vals['admin_email'] === '' || !filter_var($vals['admin_email'], FILTER_VALIDATE_EMAIL)) {
        $gabim = 'Plotësoni emrin e firmës dhe një email të vlefshëm.';
    } elseif (strlen($adminPass) < 6) {
        $gabim = 'Fjalëkalimi i administratorit duhet të ketë të paktën 6 karaktere.';
    } else {
        try {
            $dsn = 'mysql:host=' . $vals['db_host'] . ';dbname=' . $vals['db_name'] . ';charset=utf8mb4';
            $pdo = new PDO($dsn, $vals['db_user'], $vals['db_pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 6,
            ]);

            $schemaFile = __DIR__ . '/core/schema-klient.sql';
            if (!is_file($schemaFile)) {
                $schemaFile = __DIR__ . '/templates/schema-app.sql';
            }
            $sql = file_get_contents($schemaFile);
            if ($sql === false) {
                throw new RuntimeException('Skema SQL nuk u gjet.');
            }
            $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
            // Ekzekuto deklaratat CREATE TABLE IF NOT EXISTS (pa fshirje tabelash)
            $stmts = array_filter(array_map('trim', explode(';', $sql)));
            foreach ($stmts as $st) {
                if ($st === '') continue;
                $pdo->exec($st);
            }

            // Krijo / përditëso administratorin
            $hash = password_hash($adminPass, PASSWORD_DEFAULT);
            $emriAdmin = $vals['admin_emri'] !== '' ? $vals['admin_emri'] : 'Administrator';
            $stU = $pdo->prepare('INSERT INTO perdorues (emri, email, fjalekalim_hash, roli, aktiv) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE emri = VALUES(emri), fjalekalim_hash = VALUES(fjalekalim_hash), roli = VALUES(roli), aktiv = 1');
            $stU->execute([$emriAdmin, $vals['admin_email'], $hash, 'pronar']);

            // Ruaj emrin e firmës dhe cilësimet fillestare
            $stC = $pdo->prepare('INSERT INTO cilesime (celes, vlera) VALUES (?, ?) ON DUPLICATE KEY UPDATE vlera = VALUES(vlera)');
            $stC->execute(['firma_emri', $vals['firma']]);
            $stC->execute(['monedha', 'ALL']);
            $stC->execute(['dite_paraprak', '30']);
            $stC->execute(['dite_urgjent', '7']);

            // Shkruaj config.php
            $cfgPhp = "<?php\n"
                . "// Konfigurimi i klientit — gjeneruar më " . date('Y-m-d H:i:s') . "\n"
                . "define('DB_HOST', " . var_export($vals['db_host'], true) . ");\n"
                . "define('DB_PORT', 3306);\n"
                . "define('DB_NAME', " . var_export($vals['db_name'], true) . ");\n"
                . "define('DB_USER', " . var_export($vals['db_user'], true) . ");\n"
                . "define('DB_PASS', " . var_export($vals['db_pass'], true) . ");\n"
                . "define('DB_SOCKET', '');\n"
                . "define('AKTIVIZIM_URL', '');\n";

            if (file_put_contents($configPath, $cfgPhp) === false) {
                throw new RuntimeException('Nuk mund të shkruhet config.php. Kontrollo lejet e dosjes.');
            }
            @chmod($configPath, 0640);
            @file_put_contents(__DIR__ . '/core/instaluar.lock', date('c') . "\n");

            header('Location: app/licenca.php', true, 303);
            exit;
        } catch (Throwable $e) {
            $gabim = 'Gabim gjatë instalimit: ' . $e->getMessage();
        }
    }
}

function e_val(string $v): string {
    return htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
}
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instalim i shpejtë — Sistemi i Flotës</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a;padding:24px}
.wrap{max-width:560px;margin:20px auto;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(15,23,42,.08);padding:28px;border:1px solid #e2e8f0}
h1{margin:0 0 6px;font-size:22px;color:#1e3a8a}
p.sub{margin:0 0 20px;color:#475569;font-size:14px}
h2{margin:20px 0 10px;font-size:15px;color:#334155;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px;color:#1e293b}
input{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}
input:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.15)}
.hint{font-size:12px;color:#64748b;margin-top:4px}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:12px;border-radius:8px;margin-bottom:16px;font-size:14px}
button{width:100%;margin-top:22px;padding:12px;border:0;border-radius:10px;background:#1e40af;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
button:hover{background:#1d4ed8}
.foot{margin-top:14px;text-align:center;font-size:13px;color:#64748b}
.foot a{color:#1e40af;text-decoration:none}
</style>
</head>
<body>
<div class="wrap">
    <h1>Instalim i shpejtë i Flotës</h1>
    <p class="sub">Krijon tabelat (pa fshirë asgjë) dhe llogarinë e pronarit.</p>
    <?php if ($gabim !== ''): ?>
        <div class="err"><?= e_val($gabim) ?></div>
    <?php endif; ?>
    <form method="post" autocomplete="off">
        <h2>1. Databaza MySQL</h2>
        <label for="db_host">Serveri DB</label>
        <input id="db_host" name="db_host" required value="<?= e_val($vals['db_host']) ?>" placeholder="sqlXXX.infinityfree.com (JO localhost te InfinityFree)">
        <div class="hint">Te InfinityFree vendosni adresën e saktë të MySQL Hostname nga paneli.</div>

        <label for="db_name">Emri i DB</label>
        <input id="db_name" name="db_name" required value="<?= e_val($vals['db_name']) ?>" placeholder="emri_db_flota">

        <label for="db_user">Përdoruesi DB</label>
        <input id="db_user" name="db_user" required value="<?= e_val($vals['db_user']) ?>" placeholder="perdoruesi_db">

        <label for="db_pass">Fjalëkalimi DB</label>
        <input id="db_pass" name="db_pass" type="password" value="<?= e_val($vals['db_pass']) ?>">

        <h2>2. Firma dhe Administratori</h2>
        <label for="firma">Emri i firmës</label>
        <input id="firma" name="firma" required value="<?= e_val($vals['firma']) ?>" placeholder="p.sh. Lala Transport sh.p.k.">

        <label for="admin_emri">Emri yt</label>
        <input id="admin_emri" name="admin_emri" value="<?= e_val($vals['admin_emri']) ?>" placeholder="Emri dhe Mbiemri">

        <label for="admin_email">Email i administratorit</label>
        <input id="admin_email" name="admin_email" type="email" required value="<?= e_val($vals['admin_email']) ?>" placeholder="admin@firma.al">

        <label for="admin_fjalekalim">Fjalëkalimi i administratorit</label>
        <input id="admin_fjalekalim" name="admin_fjalekalim" type="password" required minlength="6" placeholder="Minimumi 6 karaktere">

        <button type="submit">Instalo sistemin</button>
    </form>
    <div class="foot">Keni nevojë për opsione shtesë (port, socket, SMTP)? <a href="instalim.php">Hap instaluesin e plotë</a></div>
</div>
</body>
</html>
