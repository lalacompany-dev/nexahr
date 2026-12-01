<?php
/**
 * app/raportet.php — Raporte të përmbledhura financiare dhe operative
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

kerko_hyrje();
$pdo = db();
$nga = trim((string)($_GET['nga'] ?? date('Y-m-01')));
$deri = trim((string)($_GET['deri'] ?? date('Y-m-d')));

$st = $pdo->prepare("
    SELECT m.id, m.targa, m.marka, m.modeli,
        COALESCE((SELECT SUM(shuma) FROM furnizime WHERE mjet_id=m.id AND data_furnizimit BETWEEN ? AND ?),0) AS karburant,
        COALESCE((SELECT SUM(litra) FROM furnizime WHERE mjet_id=m.id AND data_furnizimit BETWEEN ? AND ?),0) AS litra,
        COALESCE((SELECT SUM(kosto) FROM servise WHERE mjet_id=m.id AND data_servisit BETWEEN ? AND ?),0) AS servise,
        COALESCE((SELECT SUM(shuma) FROM shpenzime WHERE mjet_id=m.id AND data_shpenzimit BETWEEN ? AND ?),0) AS shpenzime
    FROM mjete m ORDER BY m.targa ASC
");
$st->execute([$nga, $deri, $nga, $deri, $nga, $deri, $nga, $deri]);
$rows = $st->fetchAll();

app_header('Raportet e Flotës', 'raportet');
?>
<div class="card no-print">
    <form method="get" style="display:flex;gap:12px;align-items:end;flex-wrap:wrap">
        <div><label>Nga data</label><input name="nga" type="date" value="<?= h($nga) ?>"></div>
        <div><label>Deri më</label><input name="deri" type="date" value="<?= h($deri) ?>"></div>
        <button type="submit" class="btn">Filtro</button>
        <button type="button" class="btn sec" onclick="window.print()">Printo raportin</button>
    </form>
</div>

<div class="card">
    <h2>Shpenzimet sipas mjetit (<?= h(format_data($nga)) ?> — <?= h(format_data($deri)) ?>)</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Targa</th><th>Mjeti</th><th>Litra</th><th>Karburant</th><th>Servise</th><th>Shpenzime</th><th>Totali</th><th></th></tr></thead>
        <tbody>
        <?php
        $totK = 0; $totS = 0; $totSh = 0; $totL = 0;
        foreach ($rows as $r):
            $tot = (float)$r['karburant'] + (float)$r['servise'] + (float)$r['shpenzime'];
            $totK += (float)$r['karburant']; $totS += (float)$r['servise']; $totSh += (float)$r['shpenzime']; $totL += (float)$r['litra'];
        ?>
            <tr>
                <td><strong><?= h($r['targa']) ?></strong></td>
                <td><?= h(trim($r['marka'] . ' ' . $r['modeli'])) ?></td>
                <td><?= number_format((float)$r['litra'], 1) ?> L</td>
                <td><?= h(format_leke($r['karburant'])) ?></td>
                <td><?= h(format_leke($r['servise'])) ?></td>
                <td><?= h(format_leke($r['shpenzime'])) ?></td>
                <td><strong><?= h(format_leke($tot)) ?></strong></td>
                <td class="no-print"><a class="btn sec sm" href="raport.php?mjet_id=<?= (int)$r['id'] ?>">Detaje</a></td>
            </tr>
        <?php endforeach; ?>
        </tbody>
        <tfoot>
            <tr>
                <th colspan="2">TOTALI I FLOTËS</th>
                <th><?= number_format($totL, 1) ?> L</th>
                <th><?= h(format_leke($totK)) ?></th>
                <th><?= h(format_leke($totS)) ?></th>
                <th><?= h(format_leke($totSh)) ?></th>
                <th><?= h(format_leke($totK + $totS + $totSh)) ?></th>
                <th></th>
            </tr>
        </tfoot>
    </table></div>
</div>
<?php
app_footer();
