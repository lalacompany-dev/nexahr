<?php
/**
 * platform/hyrje.php — Hyrja e administratorit të platformës
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
plat_sesioni_fillo();

if (!plat_konfiguruar()) {
    header('Location: ../install/index.php', true, 302);
    exit;
}

if (plat_admin_aktual()) {
    header('Location: panel.php', true, 302);
    exit;
}

$gabim = '';
$emailVal = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $emailVal = trim((string)($_POST['email'] ?? ''));
    $pass = (string)($_POST['fjalekalim'] ?? '');
    if (!plat_csrf_verifiko()) {
        $gabim = 'Kërkesë e pavlefshme (CSRF).';
    } elseif ($emailVal === '' || $pass === '') {
        $gabim = 'Plotësoni emailin dhe fjalëkalimin.';
    } else {
        try {
            $st = plat_db()->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
            $st->execute([$emailVal]);
            $u = $st->fetch();
            if (!$u || (int)$u['aktiv'] !== 1 || !password_verify($pass, (string)$u['fjalekalim_hash'])) {
                $gabim = 'Emaili ose fjalëkalimi është i gabuar.';
            } else {
                session_regenerate_id(true);
                $_SESSION['plat_user'] = [
                    'id' => (int)$u['id'],
                    'emri' => (string)$u['emri'],
                    'email' => (string)$u['email'],
                    'roli' => (string)$u['roli'],
                ];
                plat_db()->prepare('UPDATE users SET hyrja_fundit = NOW() WHERE id = ?')->execute([(int)$u['id']]);
                plat_audit('hyrje_platforme', null, 'Hyrje admin: ' . $u['email']);
                header('Location: panel.php', true, 303);
                exit;
            }
        } catch (Throwable $e) {
            $gabim = 'Gabim në lidhjen me databazën.';
        }
    }
}

$emriPlat = defined('PLAT_EMRI') ? PLAT_EMRI : 'Platforma Flota';
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hyrje — <?= h($emriPlat) ?></title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f172a;padding:20px}
.box{width:100%;max-width:400px;background:#fff;border-radius:16px;padding:28px;box-shadow:0 24px 60px rgba(0,0,0,.4)}
h1{margin:0 0 6px;font-size:21px;color:#1e3a8a}
p{margin:0 0 18px;font-size:13px;color:#64748b}
label{display:block;font-size:13px;font-weight:600;margin:10px 0 5px}
input{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:10px;border-radius:8px;font-size:13px;margin-bottom:12px}
button{width:100%;margin-top:18px;padding:12px;border:0;border-radius:10px;background:#1e40af;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
</style>
</head>
<body>
<div class="box">
    <h1><?= h($emriPlat) ?></h1>
    <p>Paneli i shitësit (menaxhim klientësh & licencash)</p>
    <?php if ($gabim !== ''): ?><div class="err"><?= h($gabim) ?></div><?php endif; ?>
    <form method="post">
        <input type="hidden" name="_csrf" value="<?= h(plat_csrf_token()) ?>">
        <label>Email</label>
        <input name="email" type="email" required autofocus value="<?= h($emailVal) ?>">
        <label>Fjalëkalimi</label>
        <input name="fjalekalim" type="password" required>
        <button type="submit">Hyr në platformë</button>
    </form>
</div>
</body>
</html>
