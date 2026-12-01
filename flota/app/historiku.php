<?php
/**
 * app/historiku.php — Audit log (audit_vendor)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

kerko_hyrje();
$rows = db()->query('SELECT * FROM audit_vendor ORDER BY id DESC LIMIT 200')->fetchAll();

app_header('Historiku i veprimeve (Audit)', 'historiku');
?>
<div class="card">
    <h2>200 veprimet e fundit</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Koha</th><th>Përdoruesi</th><th>Veprimi</th><th>Tabela</th><th>Detaje</th><th>IP</th></tr></thead>
        <tbody>
        <?php foreach ($rows as $r): ?>
            <tr>
                <td><?= h(date('d.m.Y H:i:s', strtotime($r['krijuar_me']))) ?></td>
                <td><?= h($r['perdorues_emri']) ?></td>
                <td><span class="pill"><?= h($r['veprimi']) ?></span></td>
                <td><?= h($r['tabela'] ?: '—') ?></td>
                <td><?= h($r['detaje'] ?: '—') ?></td>
                <td><code><?= h($r['ip']) ?></code></td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$rows): ?><tr><td colspan="6">Nuk ka ende regjistrime.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>
<?php
app_footer();
