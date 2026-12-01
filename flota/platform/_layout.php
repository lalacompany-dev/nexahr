<?php
/**
 * platform/_layout.php — Pamja e panelit të platformës
 */
declare(strict_types=1);

function plat_header(string $titulli, string $aktiv = 'panel'): void {
    $u = plat_admin_aktual();
    $flash = plat_flash_merr();
    $emriPlat = defined('PLAT_EMRI') ? PLAT_EMRI : 'Platforma Flota';
    $links = [
        'panel' => ['Kompanitë & Abonimet', 'panel.php'],
        'paketa' => ['Paketat ZIP & Licencat', 'paketa.php'],
        'posta' => ['Posta SMTP', 'posta.php'],
        'llogaria' => ['Llogaria & Audit', 'llogaria.php'],
    ];
    ?><!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= h($titulli) ?> — <?= h($emriPlat) ?></title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a;font-size:14px}
.bar{background:#0f172a;color:#fff;padding:12px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.bar a{color:#cbd5e1;text-decoration:none;padding:7px 12px;border-radius:8px;font-size:13.5px}
.bar a:hover{background:rgba(255,255,255,.08);color:#fff}
.bar a.akt{background:#1e40af;color:#fff;font-weight:600}
.wrap{max-width:1320px;margin:22px auto;padding:0 20px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-bottom:20px}
.kpi{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px}
.kpi .lbl{font-size:12px;color:#64748b;font-weight:600}
.kpi .val{font-size:24px;font-weight:800;margin-top:4px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:18px}
.card h2{margin:0 0 12px;font-size:16px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.tbl-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{padding:9px 10px;border-bottom:1px solid #e2e8f0;text-align:left}
th{background:#f8fafc;color:#475569;font-size:12px;text-transform:uppercase}
label{display:block;font-size:12.5px;font-weight:600;margin:8px 0 4px}
input,select,textarea{width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px}
.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:0;background:#1e40af;color:#fff;font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none}
.btn.sec{background:#fff;color:#334155;border:1px solid #cbd5e1}
.btn.ok{background:#15803d}
.btn.sm{padding:5px 10px;font-size:12px}
.pill{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600}
.pill.aktiv{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}
.pill.prove{background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe}
.pill.pezulluar{background:#fff7ed;color:#9a3412;border:1px solid #fed7aa}
.pill.mbyllur{background:#fef2f2;color:#991b1b;border:1px solid #fecaca}
.flash{padding:12px 16px;border-radius:10px;margin-bottom:16px}
.flash.ok{background:#f0fdf4;border:1px solid #bbf7d0;color:#166534}
.flash.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}
</style>
</head>
<body>
<header class="bar">
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        <strong style="font-size:16px"><?= h($emriPlat) ?></strong>
        <nav style="display:flex;gap:6px;flex-wrap:wrap">
            <?php foreach ($links as $k => [$lbl, $href]): ?>
                <a href="<?= h($href) ?>" class="<?= $aktiv === $k ? 'akt' : '' ?>"><?= h($lbl) ?></a>
            <?php endforeach; ?>
        </nav>
    </div>
    <div style="display:flex;align-items:center;gap:10px">
        <span style="font-size:13px;color:#94a3b8"><?= h($u['email'] ?? '') ?></span>
        <a href="dil.php" style="color:#f87171">Dil</a>
    </div>
</header>
<main class="wrap">
    <?php if ($flash): ?>
        <div class="flash <?= $flash['tipi'] === 'ok' ? 'ok' : 'err' ?>"><?= h($flash['mesazhi']) ?></div>
    <?php endif; ?>
    <?php
}

function plat_footer(): void {
    echo '</main></body></html>';
}
