<?php
/**
 * app/njoftime.php — Njoftimet dhe kujtesat e skadencave + dërgim SMTP
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

$u = kerko_hyrje();
$diteParaprak = (int)cilesim_merr('dite_paraprak', '30');
$diteUrgjent = (int)cilesim_merr('dite_urgjent', '7');
$skadencat = llogarit_skadencat($diteParaprak, $diteUrgjent);

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['veprimi'] ?? '') === 'dergo_kujtese') {
    if (!csrf_verifiko()) {
        flash_vendos('err', 'CSRF i pavlefshëm.');
    } else {
        $marresi = trim((string)($_POST['email'] ?? cilesim_merr('email_njoftimesh', '')));
        $cfg = smtp_konfig_nga_db();
        if ($marresi === '') {
            flash_vendos('err', 'Vendosni emailin e marrësit.');
        } else {
            $html = '<h3>Kujtesë skadencash — ' . h(firma_emri()) . '</h3><ul>';
            foreach ($skadencat as $s) {
                $html .= '<li><strong>' . h($s['targa']) . '</strong> — ' . h($s['tipi'] . ': ' . $s['emertimi']) . ' (' . h(format_data($s['data'])) . ')</li>';
            }
            $html .= '</ul>';
            $r = posta_dergo($cfg, $marresi, 'Kujtesë skadencash — ' . firma_emri(), $html, true);
            if ($r['ok']) {
                audit_shto('njoftim_smtp', '', null, 'Dërguar te ' . $marresi);
                flash_vendos('ok', 'Emaili i kujtesës u dërgua te ' . $marresi);
            } else {
                flash_vendos('err', 'Dërgimi dështoi: ' . $r['arsye']);
            }
        }
    }
    header('Location: njoftime.php', true, 303);
    exit;
}

app_header('Njoftimet & Kujtesat', 'njoftime');
?>
<div class="grid2">
    <div class="card">
        <h2>Dërgo kujtesë me Email (SMTP)</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= h(csrf_token()) ?>">
            <input type="hidden" name="veprimi" value="dergo_kujtese">
            <label>Emaili i marrësit</label>
            <input name="email" type="email" required value="<?= h(cilesim_merr('email_njoftimesh', $u['email'])) ?>">
            <p style="font-size:13px;color:var(--mut)">Do të dërgohen <?= count($skadencat) ?> skadenca të afërta (brenda <?= $diteParaprak ?> ditësh).</p>
            <button type="submit" class="btn">Dërgo tani me SMTP</button>
        </form>
    </div>
    <div class="card">
        <h2>Skadencat aktive (<?= count($skadencat) ?>)</h2>
        <div class="tbl-wrap"><table>
            <thead><tr><th>Targa</th><th>Tipi</th><th>Dokumenti</th><th>Skadimi</th><th>Mbetur</th></tr></thead>
            <tbody>
            <?php foreach ($skadencat as $s): ?>
                <tr>
                    <td><strong><?= h($s['targa']) ?></strong></td>
                    <td><?= h($s['tipi']) ?></td>
                    <td><?= h($s['emertimi']) ?></td>
                    <td><?= h(format_data($s['data'])) ?></td>
                    <td><span class="pill <?= $s['dite'] < 0 || $s['urgjent'] ? 'bad' : 'warn' ?>"><?= $s['dite'] < 0 ? 'Skaduar' : $s['dite'] . ' ditë' ?></span></td>
                </tr>
            <?php endforeach; ?>
            <?php if (!$skadencat): ?><tr><td colspan="5">Asnjë kujtesë aktive.</td></tr><?php endif; ?>
            </tbody>
        </table></div>
    </div>
</div>
<?php
app_footer();
