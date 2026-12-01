<?php
/**
 * app/backup.php — Backup i DB në PHP të pastër (pa exec / mysqldump, 0 DROP TABLE)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

kerko_hyrje();
if (!ka_leje(['pronar', 'menaxher'])) {
    flash_vendos('err', 'Vetëm pronari ose menaxheri mund të shkarkojë backup.');
    header('Location: index.php', true, 302);
    exit;
}

if (isset($_GET['shkarko']) && $_GET['shkarko'] === 'sql') {
    $pdo = db();
    $tabelat = ['mjete', 'dokumente', 'taksa_kolaudime', 'shpenzime', 'furnizime', 'servise', 'intervale_servisi', 'flete_udhetimi', 'kupona', 'cilesime', 'perdorues', 'audit_vendor'];
    $dump = "-- Backup i Sistemit të Flotës (" . firma_emri() . ")\n"
        . "-- Data: " . date('Y-m-d H:i:s') . "\n"
        . "-- 0 DROP TABLE — i sigurt për import.\n\n"
        . "SET NAMES utf8mb4;\n\n";

    foreach ($tabelat as $t) {
        try {
            $cr = $pdo->query("SHOW CREATE TABLE `{$t}`")->fetch(PDO::FETCH_NUM);
            if ($cr && !empty($cr[1])) {
                $createSql = preg_replace('/^CREATE TABLE /i', 'CREATE TABLE IF NOT EXISTS ', $cr[1]);
                $dump .= $createSql . ";\n\n";
            }
            $rows = $pdo->query("SELECT * FROM `{$t}`")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $row) {
                $cols = array_map(fn($c) => '`' . $c . '`', array_keys($row));
                $vals = array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($row));
                $dump .= 'INSERT IGNORE INTO `' . $t . '` (' . implode(', ', $cols) . ') VALUES (' . implode(', ', $vals) . ");\n";
            }
            $dump .= "\n";
        } catch (Throwable $e) {
            $dump .= "-- Tabela {$t} u anashkalua: " . $e->getMessage() . "\n";
        }
    }

    audit_shto('backup_db', '', null, 'Shkarkim backup SQL');
    header('Content-Type: application/sql; charset=UTF-8');
    header('Content-Disposition: attachment; filename="backup-flota-' . date('Y-m-d-His') . '.sql"');
    echo $dump;
    exit;
}

app_header('Backup i Databazës', 'backup');
?>
<div class="card">
    <h2>Kopje sigurie e plotë (SQL)</h2>
    <p>Shkarkoni rregullisht kopjen e databazës suaj, veçanërisht nëse përdorni hosting falas (si InfinityFree) që mund të fshijë databazën pas mosaktivitetit të gjatë.</p>
    <p style="color:var(--mut);font-size:13px">Skedari gjenerohet me <code>CREATE TABLE IF NOT EXISTS</code> dhe <code>INSERT IGNORE</code> (0 DROP TABLE).</p>
    <a class="btn" href="backup.php?shkarko=sql">⬇ Shkarko Backup SQL tani</a>
</div>
<?php
app_footer();
