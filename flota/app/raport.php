<?php
/**
 * app/raport.php — Raport individual për një mjet
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

kerko_hyrje();
$pdo = db();
$mjetId = (int)($_GET['mjet_id'] ?? 0);
$st = $pdo->prepare('SELECT * FROM mjete WHERE id = ?');
$st->execute([$mjetId]);
$m = $st->fetch();
if (!$m) {
    flash_vendos('err', 'Mjeti nuk u gjet.');
    header('Location: index.php?tab=mjetet', true, 302);
    exit;
}

$dok = $pdo->prepare('SELECT * FROM dokumente WHERE mjet_id = ? ORDER BY data_skadimit ASC'); $dok->execute([$mjetId]);
$fur = $pdo->prepare('SELECT * FROM furnizime WHERE mjet_id = ? ORDER BY data_furnizimit DESC LIMIT 20'); $fur->execute([$mjetId]);
$srv = $pdo->prepare('SELECT * FROM servise WHERE mjet_id = ? ORDER BY data_servisit DESC LIMIT 20'); $srv->execute([$mjetId]);

app_header('Raporti i mjetit: ' . $m['targa'], 'raportet');
?>
<div class="card">
    <h2><?= h($m['targa']) ?> — <?= h(trim($m['marka'] . ' ' . $m['modeli'])) ?> <button class="btn sec sm no-print" onclick="window.print()">Printo</button></h2>
    <div class="grid3">
        <div><strong>Viti:</strong> <?= h((string)($m['viti'] ?: '—')) ?></div>
        <div><strong>Karburanti:</strong> <?= h($m['karburanti']) ?></div>
        <div><strong>Km aktuale:</strong> <?= number_format((int)$m['km_aktuale']) ?> km</div>
        <div><strong>Shoferi:</strong> <?= h($m['perdoruesi'] ?: '—') ?></div>
        <div><strong>Shasia:</strong> <?= h($m['shasi'] ?: '—') ?></div>
        <div><strong>Statusi:</strong> <?= h($m['statusi']) ?></div>
    </div>
</div>

<div class="grid2">
    <div class="card">
        <h2>Dokumentet</h2>
        <table><thead><tr><th>Lloji</th><th>Nr.</th><th>Skadimi</th></tr></thead><tbody>
        <?php foreach ($dok->fetchAll() as $d): ?>
            <tr><td><?= h($d['lloji']) ?></td><td><?= h($d['nr_dokumenti']) ?></td><td><?= h(format_data($d['data_skadimit'])) ?></td></tr>
        <?php endforeach; ?>
        </tbody></table>
    </div>
    <div class="card">
        <h2>Serviset e fundit</h2>
        <table><thead><tr><th>Data</th><th>Lloji</th><th>Km</th><th>Kosto</th></tr></thead><tbody>
        <?php foreach ($srv->fetchAll() as $s): ?>
            <tr><td><?= h(format_data($s['data_servisit'])) ?></td><td><?= h($s['lloji']) ?></td><td><?= number_format((int)$s['km_servisit']) ?></td><td><?= h(format_leke($s['kosto'])) ?></td></tr>
        <?php endforeach; ?>
        </tbody></table>
    </div>
</div>
<div class="card">
    <h2>Furnizimet e fundit</h2>
    <table><thead><tr><th>Data</th><th>Litra</th><th>Shuma</th><th>Km</th><th>Stacioni</th></tr></thead><tbody>
    <?php foreach ($fur->fetchAll() as $f): ?>
        <tr><td><?= h(format_data($f['data_furnizimit'])) ?></td><td><?= number_format((float)$f['litra'], 2) ?> L</td><td><?= h(format_leke($f['shuma'])) ?></td><td><?= number_format((int)$f['km_ne_furnizim']) ?></td><td><?= h($f['stacioni']) ?></td></tr>
    <?php endforeach; ?>
    </tbody></table>
</div>
<?php
app_footer();
