<?php
/**
 * app/flete_print.php — Printim fletë udhëtimi me QR lokal (pa CDN)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
kerko_hyrje();

$id = (int)($_GET['id'] ?? 0);
$st = db()->prepare('SELECT f.*, m.targa, m.marka, m.modeli FROM flete_udhetimi f JOIN mjete m ON m.id = f.mjet_id WHERE f.id = ?');
$st->execute([$id]);
$f = $st->fetch();
if (!$f) {
    echo 'Fleta e udhëtimit nuk u gjet.';
    exit;
}
$firma = firma_emri();
?>
<!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<title>Fletë Udhëtimi <?= h($f['nr_flete']) ?></title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:24px;color:#0f172a}
.sheet{max-width:760px;margin:0 auto;border:2px solid #0f172a;padding:24px;border-radius:8px}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:16px}
h1{margin:0;font-size:20px}
table{width:100%;border-collapse:collapse;margin:14px 0}
td,th{border:1px solid #cbd5e1;padding:9px 12px;text-align:left}
th{background:#f8fafc;width:32%}
.signs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px}
.sign{border-top:1px solid #0f172a;padding-top:6px;text-align:center;font-size:13px}
@media print{.no-print{display:none}}
</style>
</head>
<body>
<div class="no-print" style="max-width:760px;margin:0 auto 12px;display:flex;gap:10px">
    <button onclick="window.print()" style="padding:8px 16px;cursor:pointer">Printo fletën</button>
    <a href="index.php?tab=flete" style="padding:8px 14px;border:1px solid #cbd5e1;text-decoration:none;color:#0f172a">Kthehu</a>
</div>
<div class="sheet">
    <div class="head">
        <div>
            <h1><?= h($firma) ?></h1>
            <div><strong>FLETË UDHËTIMI Nr. <?= h($f['nr_flete']) ?></strong></div>
            <div>Data e printimit: <?= date('d.m.Y H:i') ?></div>
        </div>
        <div id="qr"></div>
    </div>
    <table>
        <tr><th>Mjeti / Targa</th><td><strong><?= h($f['targa']) ?></strong> — <?= h(trim($f['marka'] . ' ' . $f['modeli'])) ?></td></tr>
        <tr><th>Shoferi</th><td><?= h($f['shoferi']) ?></td></tr>
        <tr><th>Nisja → Destinacioni</th><td><?= h($f['nisja']) ?> → <?= h($f['destinacioni']) ?></td></tr>
        <tr><th>Data / Ora e nisjes</th><td><?= h($f['data_nisjes']) ?></td></tr>
        <tr><th>Data / Ora e mbërritjes</th><td><?= h($f['data_mberritjes'] ?: '—') ?></td></tr>
        <tr><th>Km në nisje / mbërritje</th><td><?= number_format((int)$f['km_nisje']) ?> km / <?= $f['km_mberritje'] !== null ? number_format((int)$f['km_mberritje']) . ' km' : '—' ?></td></tr>
        <tr><th>Qëllimi</th><td><?= h($f['qellimi'] ?: '—') ?></td></tr>
        <tr><th>Shënime</th><td><?= h($f['shenime'] ?: '—') ?></td></tr>
    </table>
    <div class="signs">
        <div class="sign">Nënshkrimi i Dispeçerit / Përgjegjësit</div>
        <div class="sign">Nënshkrimi i Shoferit (<?= h($f['shoferi']) ?>)</div>
    </div>
</div>
<script src="qrcode.min.js"></script>
<script>
FlotaQR.render(document.getElementById('qr'), <?= json_encode($f['nr_flete'] . '|' . $f['targa'] . '|' . $f['shoferi']) ?>, 76);
</script>
</body>
</html>
