<?php
/**
 * app/hyrje.php — Hyrja në panelin e klientit
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
sesioni_fillo();

if (isset($_GET['dil'])) {
    if (perdorues_aktual()) {
        audit_shto('dalje', 'perdorues', (int)perdorues_aktual()['id'], 'Dalje nga sistemi');
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'] ?? '', (bool)$p['secure'], (bool)$p['httponly']);
    }
    session_destroy();
    header('Location: hyrje.php', true, 302);
    exit;
}

if (!flota_konfiguruar()) {
    header('Location: ../instalo-shpejt.php', true, 302);
    exit;
}

kerko_licence();

if (perdorues_aktual()) {
    header('Location: index.php', true, 302);
    exit;
}

$gabim = '';
$emailVal = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $emailVal = trim((string)($_POST['email'] ?? ''));
    $pass = (string)($_POST['fjalekalim'] ?? '');

    if (!csrf_verifiko()) {
        $gabim = 'Sesioni skadoi. Rifreskoni faqen dhe provoni përsëri.';
    } elseif ($emailVal === '' || $pass === '') {
        $gabim = 'Plotësoni emailin dhe fjalëkalimin.';
    } else {
        try {
            $st = db()->prepare('SELECT * FROM perdorues WHERE email = ? LIMIT 1');
            $st->execute([$emailVal]);
            $u = $st->fetch();
            if (!$u || (int)$u['aktiv'] !== 1 || !password_verify($pass, (string)$u['fjalekalim_hash'])) {
                $gabim = 'Emaili ose fjalëkalimi është i gabuar.';
            } else {
                session_regenerate_id(true);
                $_SESSION['flota_user'] = [
                    'id' => (int)$u['id'],
                    'emri' => (string)$u['emri'],
                    'email' => (string)$u['email'],
                    'roli' => (string)$u['roli'],
                ];
                db()->prepare('UPDATE perdorues SET hyrja_fundit = NOW() WHERE id = ?')->execute([(int)$u['id']]);
                audit_shto('hyrje', 'perdorues', (int)$u['id'], 'Hyrje e suksesshme');
                header('Location: index.php', true, 303);
                exit;
            }
        } catch (Throwable $e) {
            $gabim = 'Gabim në lidhjen me databazën.';
        }
    }
}

$firma = firma_emri();
$ngjyra = firma_ngjyra();
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hyrje — <?= h($firma) ?></title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:linear-gradient(135deg,#0f172a 0%,<?= h($ngjyra) ?> 100%);padding:20px}
.box{width:100%;max-width:410px;background:#fff;border-radius:16px;padding:30px;box-shadow:0 24px 60px rgba(0,0,0,.35)}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.dot{width:36px;height:36px;border-radius:10px;background:<?= h($ngjyra) ?>;color:#fff;display:grid;place-items:center;font-weight:800;font-size:18px}
h1{margin:0;font-size:20px;color:#0f172a}
p.sub{margin:0 0 20px;color:#64748b;font-size:13px}
label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px;color:#1e293b}
input{width:100%;padding:11px 12px;border:1px solid #cbd5e1;border-radius:9px;font-size:14px}
input:focus{outline:none;border-color:<?= h($ngjyra) ?>;box-shadow:0 0 0 3px rgba(30,64,175,.15)}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:10px 12px;border-radius:8px;font-size:13px;margin-bottom:14px}
button{width:100%;margin-top:20px;padding:12px;border:0;border-radius:10px;background:<?= h($ngjyra) ?>;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.foot{margin-top:16px;text-align:center;font-size:12px;color:#64748b}
</style>
</head>
<body>
<div class="box">
    <div class="brand">
        <div class="dot"><?= h(mb_strtoupper(mb_substr($firma, 0, 1))) ?></div>
        <div>
            <h1>Hyrje — <?= h($firma) ?></h1>
        </div>
    </div>
    <p class="sub">Sistemi i Menaxhimit të Flotës</p>
    <?php if ($gabim !== ''): ?><div class="err"><?= h($gabim) ?></div><?php endif; ?>
    <form method="post">
        <input type="hidden" name="_csrf" value="<?= h(csrf_token()) ?>">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required autofocus value="<?= h($emailVal) ?>" placeholder="email@firma.al">
        <label for="fjalekalim">Fjalëkalimi</label>
        <input id="fjalekalim" name="fjalekalim" type="password" required placeholder="••••••••">
        <button type="submit">Hyr në panel</button>
    </form>
    <div class="foot">Licenca e verifikuar lokalisht</div>
</div>
</body>
</html>
