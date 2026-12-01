<?php
/**
 * app/eksport.php — Eksport CSV/Excel (UTF-8 BOM)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

kerko_hyrje();
$pdo = db();

$tabela = trim((string)($_GET['shkarko'] ?? ''));
$lejuara = [
    'mjete' => 'SELECT id,targa,marka,modeli,viti,karburanti,km_aktuale,perdoruesi,statusi FROM mjete ORDER BY targa',
    'dokumente' => 'SELECT d.id,m.targa,d.lloji,d.nr_dokumenti,d.data_leshimit,d.data_skadimit,d.institucioni,d.kosto FROM dokumente d JOIN mjete m ON m.id=d.mjet_id ORDER BY d.data_skadimit',
    'furnizime' => 'SELECT f.id,m.targa,f.data_furnizimit,f.litra,f.cmimi_liter,f.shuma,f.km_ne_furnizim,f.stacioni,f.shoferi FROM furnizime f JOIN mjete m ON m.id=f.mjet_id ORDER BY f.data_furnizimit DESC',
    'servise' => 'SELECT s.id,m.targa,s.data_servisit,s.lloji,s.pershkrimi,s.km_servisit,s.kosto,s.servisi_emri FROM servise s JOIN mjete m ON m.id=s.mjet_id ORDER BY s.data_servisit DESC',
    'shpenzime' => 'SELECT s.id,COALESCE(m.targa,"") AS targa,s.data_shpenzimit,s.kategoria,s.pershkrimi,s.shuma,s.furnitori FROM shpenzime s LEFT JOIN mjete m ON m.id=s.mjet_id ORDER BY s.data_shpenzimit DESC',
    'flete_udhetimi' => 'SELECT f.id,m.targa,f.nr_flete,f.shoferi,f.nisja,f.destinacioni,f.data_nisjes,f.data_mberritjes,f.km_nisje,f.km_mberritje,f.statusi FROM flete_udhetimi f JOIN mjete m ON m.id=f.mjet_id ORDER BY f.data_nisjes DESC',
];

if ($tabela !== '' && isset($lejuara[$tabela])) {
    $rows = $pdo->query($lejuara[$tabela])->fetchAll();
    audit_shto('eksport_csv', $tabela, null, 'Eksportuar ' . count($rows) . ' rreshta');
    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="' . $tabela . '-' . date('Y-m-d') . '.csv"');
    echo "\xEF\xBB\xBF"; // BOM për Excel
    $out = fopen('php://output', 'w');
    if ($rows) {
        fputcsv($out, array_keys($rows[0]));
        foreach ($rows as $r) {
            fputcsv($out, array_values($r));
        }
    } else {
        fputcsv($out, ['Nuk ka te dhena']);
    }
    fclose($out);
    exit;
}

app_header('Eksport CSV / Excel', 'eksport');
?>
<div class="card">
    <h2>Zgjidhni tabelën për eksport (format CSV i hapshëm në Excel)</h2>
    <div class="grid3">
        <?php
        $etiketa = [
            'mjete' => 'Mjetet e flotës',
            'dokumente' => 'Dokumentet',
            'furnizime' => 'Furnizimet e karburantit',
            'servise' => 'Serviset',
            'shpenzime' => 'Shpenzimet',
            'flete_udhetimi' => 'Fletët e udhëtimit',
        ];
        foreach ($etiketa as $k => $lbl): ?>
            <div class="kpi" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px">
                <div style="font-weight:700"><?= h($lbl) ?></div>
                <a class="btn" href="eksport.php?shkarko=<?= h($k) ?>">⬇ Shkarko CSV</a>
            </div>
        <?php endforeach; ?>
    </div>
</div>
<?php
app_footer();
