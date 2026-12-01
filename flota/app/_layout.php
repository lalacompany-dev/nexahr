<?php
/**
 * app/_layout.php — Pamja e përbashkët e panelit të klientit (HTML + CSS + JS vanilla, pa CDN)
 */
declare(strict_types=1);

function app_header(string $titulli, string $aktivKey = 'paneli'): void {
    $u = perdorues_aktual();
    $firma = firma_emri();
    $ngjyra = firma_ngjyra();
    $theks = firma_theks();
    $lic = licence_detaje();
    $flash = flash_merr();
    $skadimi = $lic['data']['skadon'] ?? '';
    $diteLic = $skadimi !== '' ? dite_deri($skadimi) : null;
    $logoUrl = cilesim_merr('logo_url', '');

    $nav = [
        'Operacione' => [
            ['key' => 'paneli', 'label' => 'Paneli kryesor', 'href' => 'index.php?tab=paneli'],
            ['key' => 'mjetet', 'label' => 'Mjetet', 'href' => 'index.php?tab=mjetet'],
            ['key' => 'flete', 'label' => 'Fletë udhëtimi', 'href' => 'index.php?tab=flete'],
            ['key' => 'furnizime', 'label' => 'Furnizime karburanti', 'href' => 'index.php?tab=furnizime'],
            ['key' => 'kupona', 'label' => 'Kupona', 'href' => 'index.php?tab=kupona'],
        ],
        'Mirëmbajtje' => [
            ['key' => 'dokumente', 'label' => 'Dokumente', 'href' => 'index.php?tab=dokumente'],
            ['key' => 'taksa', 'label' => 'Taksa & Kolaudime', 'href' => 'index.php?tab=taksa'],
            ['key' => 'servise', 'label' => 'Servise', 'href' => 'index.php?tab=servise'],
            ['key' => 'intervale', 'label' => 'Intervale servisi', 'href' => 'index.php?tab=intervale'],
            ['key' => 'kalendari', 'label' => 'Kalendari', 'href' => 'index.php?tab=kalendari'],
        ],
        'Analitikë & Mjete' => [
            ['key' => 'shpenzime', 'label' => 'Shpenzime', 'href' => 'index.php?tab=shpenzime'],
            ['key' => 'statistika', 'label' => 'Statistika', 'href' => 'index.php?tab=statistika'],
            ['key' => 'raportet', 'label' => 'Raportet', 'href' => 'raportet.php'],
            ['key' => 'eksport', 'label' => 'Eksport CSV', 'href' => 'eksport.php'],
        ],
        'Administrim' => [
            ['key' => 'njoftime', 'label' => 'Njoftime & Kujtesa', 'href' => 'njoftime.php'],
            ['key' => 'perdoruesit', 'label' => 'Përdoruesit & Rolet', 'href' => 'perdoruesit.php'],
            ['key' => 'historiku', 'label' => 'Historiku (Audit)', 'href' => 'historiku.php'],
            ['key' => 'backup', 'label' => 'Backup DB', 'href' => 'backup.php'],
            ['key' => 'cilesimet', 'label' => 'Cilësimet', 'href' => 'cilesimet.php'],
        ],
    ];
    ?><!doctype html>
<html lang="sq">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="<?= h($ngjyra) ?>">
<link rel="manifest" href="manifest.php">
<title><?= h($titulli) ?> — <?= h($firma) ?></title>
<style>
:root{--p:<?= h($ngjyra) ?>;--a:<?= h($theks) ?>;--bg:#f1f5f9;--card:#ffffff;--txt:#0f172a;--mut:#64748b;--bd:#e2e8f0}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--txt);font-size:14px}
.app{display:flex;min-height:100vh}
.side{width:252px;background:#0f172a;color:#e2e8f0;display:flex;flex-direction:column;flex-shrink:0}
.side-top{padding:18px 16px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;align-items:center;gap:10px}
.side-logo{width:36px;height:36px;border-radius:10px;background:var(--p);color:#fff;display:grid;place-items:center;font-weight:800;overflow:hidden;flex-shrink:0}
.side-logo img{width:100%;height:100%;object-fit:cover}
.side-title{font-weight:700;font-size:15px;color:#fff;line-height:1.2}
.side-sub{font-size:11px;color:#94a3b8}
.nav{padding:10px 10px 20px;flex:1;overflow-y:auto}
.nav-grp{margin:14px 8px 6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;font-weight:700}
.nav a{display:block;padding:8px 11px;border-radius:8px;color:#cbd5e1;text-decoration:none;font-size:13.5px;margin-bottom:2px}
.nav a:hover{background:rgba(255,255,255,.07);color:#fff}
.nav a.akt{background:var(--p);color:#fff;font-weight:600}
.side-foot{padding:12px 14px;border-top:1px solid rgba(255,255,255,.08);font-size:12px;color:#94a3b8}
.main{flex:1;min-width:0;display:flex;flex-direction:column}
.top{background:#fff;border-bottom:1px solid var(--bd);padding:12px 22px;display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:0;z-index:20}
.top h1{margin:0;font-size:18px;font-weight:700}
.top-r{display:flex;align-items:center;gap:12px}
.pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#eff6ff;color:var(--p);border:1px solid #bfdbfe}
.pill.ok{background:#f0fdf4;color:#166534;border-color:#bbf7d0}
.pill.warn{background:#fff7ed;color:#9a3412;border-color:#fed7aa}
.pill.bad{background:#fef2f2;color:#991b1b;border-color:#fecaca}
.content{padding:22px;max-width:1380px;width:100%}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:20px}
.kpi{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:16px}
.kpi .lbl{font-size:12px;color:var(--mut);font-weight:600}
.kpi .val{font-size:24px;font-weight:800;margin-top:4px;color:var(--txt)}
.kpi .sub{font-size:12px;color:var(--mut);margin-top:4px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:18px;margin-bottom:18px}
.card h2{margin:0 0 12px;font-size:16px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.tbl-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{padding:9px 10px;border-bottom:1px solid var(--bd);text-align:left;vertical-align:middle}
th{background:#f8fafc;color:#475569;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.03em}
tr:hover td{background:#f8fafc}
label{display:block;font-size:12.5px;font-weight:600;margin:8px 0 4px;color:#334155}
input,select,textarea{width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;font-family:inherit;background:#fff}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--p);box-shadow:0 0 0 3px rgba(30,64,175,.12)}
.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid transparent;background:var(--p);color:#fff;font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none}
.btn:hover{filter:brightness(1.07)}
.btn.sec{background:#fff;color:#334155;border-color:#cbd5e1}
.btn.del{background:#dc2626;color:#fff}
.btn.sm{padding:5px 10px;font-size:12px}
.flash{padding:12px 16px;border-radius:10px;margin-bottom:16px;font-weight:500}
.flash.ok{background:#f0fdf4;border:1px solid #bbf7d0;color:#166534}
.flash.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}
.menu-btn{display:none;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;cursor:pointer}
@media(max-width:900px){
  .side{position:fixed;left:-260px;top:0;bottom:0;z-index:50;transition:left .2s}
  .side.open{left:0}
  .menu-btn{display:inline-block}
}
@media print{.side,.top,.no-print{display:none!important}.content{padding:0}}
</style>
</head>
<body>
<div class="app">
<aside class="side" id="sideNav">
    <div class="side-top">
        <div class="side-logo">
            <?php if ($logoUrl !== ''): ?>
                <img src="<?= h($logoUrl) ?>" alt="Logo">
            <?php else: ?>
                <?= h(mb_strtoupper(mb_substr($firma, 0, 1))) ?>
            <?php endif; ?>
        </div>
        <div>
            <div class="side-title"><?= h($firma) ?></div>
            <div class="side-sub">Plani: <?= h((string)($lic['data']['plan'] ?? 'standard')) ?></div>
        </div>
    </div>
    <nav class="nav">
        <?php foreach ($nav as $grp => $items): ?>
            <div class="nav-grp"><?= h($grp) ?></div>
            <?php foreach ($items as $it): ?>
                <a href="<?= h($it['href']) ?>" class="<?= $aktivKey === $it['key'] ? 'akt' : '' ?>"><?= h($it['label']) ?></a>
            <?php endforeach; ?>
        <?php endforeach; ?>
    </nav>
    <div class="side-foot">
        Licenca skadon: <strong><?= h(format_data($skadimi)) ?></strong>
        <?php if ($diteLic !== null): ?>
            <br>(edhe <?= $diteLic ?> ditë)
        <?php endif; ?>
        <br><a href="hyrje.php?dil=1" style="color:#f87171;text-decoration:none;display:inline-block;margin-top:6px">Dil nga sistemi →</a>
    </div>
</aside>
<div class="main">
    <header class="top">
        <div style="display:flex;align-items:center;gap:10px">
            <button type="button" class="menu-btn" onclick="document.getElementById('sideNav').classList.toggle('open')">☰</button>
            <h1><?= h($titulli) ?></h1>
        </div>
        <div class="top-r">
            <?php if ($u): ?>
                <span class="pill"><?= h($u['emri']) ?> · <?= h($u['roli']) ?></span>
            <?php endif; ?>
        </div>
    </header>
    <main class="content">
        <?php if ($flash): ?>
            <div class="flash <?= $flash['tipi'] === 'ok' ? 'ok' : 'err' ?>"><?= h($flash['mesazhi']) ?></div>
        <?php endif; ?>
    <?php
}

function app_footer(): void {
    $footerTxt = cilesim_merr('footer_tekst', 'Sistemi i Menaxhimit të Flotës');
    ?>
        <footer style="margin-top:24px;padding-top:12px;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px" class="no-print">
            <span><?= h($footerTxt) ?></span>
            <span><?= h(firma_emri()) ?> · <?= date('Y') ?></span>
        </footer>
    </main>
</div>
</div>
<script>
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.php').catch(function(){});
}
</script>
</body>
</html>
    <?php
}
