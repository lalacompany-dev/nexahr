<?php
/**
 * app/licenca.php — Aktivizimi i sistemit (§3.5, §5.4, §6)
 * - Kur licenca vlen: 302 -> index.php (kurrë faqe bosh 0 bajt)
 * - Kur mungon/skaduar/domain i gabuar: 403 + forma (skedari + kodi)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
sesioni_fillo();

$lic = licence_kontrollo();
if ($lic['ok']) {
    header('Location: index.php', true, 302);
    exit;
}

$gabim = '';
$sukses = '';

// 1) Aktivizimi me skedar (Rruga kryesore — punon gjithmonë te InfinityFree)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['menyra'] ?? '') === 'skedar') {
    if (!csrf_verifiko()) {
        $gabim = 'Kërkesë e pavlefshme (CSRF). Rifreskoni faqen.';
    } elseif (empty($_FILES['skedari_licence'])) {
        $gabim = 'Zgjidhni skedarin e licencës (.key).';
    } else {
        $f = $_FILES['skedari_licence'];
        if (!is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || empty($f['tmp_name'])) {
            $gabim = 'Ngarkimi i skedarit dështoi. Provoni përsëri.';
        } elseif (($f['size'] ?? 0) > 65536) {
            $gabim = 'Skedari i licencës është shumë i madh.';
        } else {
            $content = file_get_contents($f['tmp_name']);
            if ($content === false || trim($content) === '') {
                $gabim = 'Skedari i ngarkuar është bosh.';
            } else {
                $ver = licence_verifiko($content);
                if (!$ver['ok']) {
                    $gabim = 'Licencë e refuzuar: ' . $ver['arsye'];
                } elseif (!licence_ruaj($content)) {
                    $gabim = 'Nuk u arrit të ruhej skedari licence/licenca.key. Kontrolloni lejet e shkrimit.';
                } else {
                    header('Location: index.php', true, 303);
                    exit;
                }
            }
        }
    }
}

// 2) Aktivizimi me kod (opsional — vetëm nëse hosti lejon POST drejt platformës)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['menyra'] ?? '') === 'kod') {
    $kodi = aktivizim_normalizo((string)($_POST['kodi'] ?? ''));
    $apiUrl = defined('AKTIVIZIM_URL') ? trim((string)AKTIVIZIM_URL) : '';
    if (!csrf_verifiko()) {
        $gabim = 'Kërkesë e pavlefshme (CSRF).';
    } elseif (strlen($kodi) !== 12) {
        $gabim = 'Kodi i aktivizimit duhet të ketë 12 karaktere (XXXX-XXXX-XXXX).';
    } elseif ($apiUrl === '') {
        $gabim = 'URL e platformës nuk është vendosur; përdorni ngarkimin e skedarit licenca.key më lart.';
    } else {
        $host = strtolower(preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? '')) ?? '');
        $payload = json_encode(['kodi' => $kodi, 'domain' => $host]);
        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\r\nAccept: application/json\r\n",
                'content' => $payload,
                'timeout' => 10,
            ],
        ]);
        $resp = @file_get_contents($apiUrl, false, $ctx);
        $json = $resp !== false ? json_decode($resp, true) : null;
        if (!is_array($json) || empty($json['ok']) || empty($json['licenca'])) {
            $gabim = is_array($json) && !empty($json['arsye'])
                ? (string)$json['arsye']
                : 'Hosti i platformës nuk ktheu JSON të vlefshëm (përdorni ngarkimin me skedar).';
        } else {
            $ver = licence_verifiko((string)$json['licenca']);
            if ($ver['ok'] && licence_ruaj((string)$json['licenca'])) {
                header('Location: index.php', true, 303);
                exit;
            }
            $gabim = 'Licenca e kthyer nuk kaloi verifikimin: ' . ($ver['arsye'] ?? '');
        }
    }
}

http_response_code(403);
$hostAktual = h((string)($_SERVER['HTTP_HOST'] ?? 'localhost'));
$csrf = h(csrf_token());
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aktivizo sistemin — Sistemi i Flotës</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f172a;color:#0f172a;padding:24px}
.card{max-width:560px;margin:24px auto;background:#fff;border-radius:16px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.badge{display:inline-block;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}
h1{margin:10px 0 6px;font-size:22px;color:#1e3a8a}
.arsye{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;padding:12px 14px;border-radius:10px;font-size:14px;margin:14px 0}
.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:12px;border-radius:10px;font-size:14px;margin:12px 0}
.box{border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-top:16px;background:#f8fafc}
.box h2{margin:0 0 8px;font-size:16px;color:#0f172a}
label{display:block;font-size:13px;font-weight:600;margin:8px 0 6px;color:#334155}
input[type=file],input[type=text]{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font-size:14px}
button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:9px;background:#1e40af;color:#fff;font-size:14px;font-weight:600;cursor:pointer}
button.sec{background:#475569}
.meta{margin-top:14px;font-size:12px;color:#64748b;text-align:center}
</style>
</head>
<body>
<div class="card">
    <span class="badge">Licenca kërkohet (403)</span>
    <h1>Aktivizo sistemin</h1>
    <div class="arsye">
        <strong>Gjendja:</strong> <?= h($lic['arsye']) ?>
        <?php if (!empty($lic['data']['domain'])): ?>
            <br><small>Licenca aktuale është për domainin: <code><?= h((string)$lic['data']['domain']) ?></code></small>
        <?php endif; ?>
    </div>
    <?php if ($gabim !== ''): ?><div class="err"><?= h($gabim) ?></div><?php endif; ?>

    <div class="box">
        <h2>Ngarko skedarin <code>licenca.key</code> (e rekomanduar)</h2>
        <form method="post" enctype="multipart/form-data">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="menyra" value="skedar">
            <label for="skedari_licence">Skedari i licencës (.key)</label>
            <input id="skedari_licence" name="skedari_licence" type="file" accept=".key,.txt" required>
            <button type="submit">Aktivizo me skedar</button>
        </form>
    </div>

    <div class="box">
        <h2>Aktivizim me kod 12-karakteresh (opsional)</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="menyra" value="kod">
            <label for="kodi">Kodi i aktivizimit</label>
            <input id="kodi" name="kodi" type="text" maxlength="14" placeholder="XXXX-XXXX-XXXX" autocomplete="off">
            <button type="submit" class="sec">Aktivizo me kod</button>
        </form>
    </div>

    <div class="meta">Domaini aktual: <strong><?= $hostAktual ?></strong> · Verifikim lokal RSA-SHA256</div>
</div>
<script>
document.getElementById('skedari_licence')?.addEventListener('change', function () {
    if (this.files && this.files[0] && this.files[0].size > 65536) {
        alert('Skedari i zgjedhur është shumë i madh për një licencë.');
        this.value = '';
    }
});
</script>
</body>
</html>
