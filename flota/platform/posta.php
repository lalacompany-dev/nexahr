<?php
/**
 * platform/posta.php — Cilësimet globale SMTP dhe dërgimi i email-eve
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
require_once __DIR__ . '/_layout.php';

plat_kerko_hyrje();
$pdo = plat_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!plat_csrf_verifiko()) {
        plat_flash_vendos('err', 'CSRF i pavlefshëm.');
    } elseif (($_POST['act'] ?? '') === 'ruaj_smtp') {
        foreach (['smtp_host', 'smtp_port', 'smtp_user', 'smtp_nga_email', 'smtp_nga_emri', 'smtp_enkriptim'] as $k) {
            plat_cilesim_ruaj($k, trim((string)($_POST[$k] ?? '')));
        }
        if ((string)($_POST['smtp_pass'] ?? '') !== '') {
            plat_cilesim_ruaj('smtp_pass', (string)$_POST['smtp_pass']);
        }
        plat_audit('smtp_ruaj', null, 'U ruajt konfigurimi SMTP');
        plat_flash_vendos('ok', 'Cilësimet SMTP u ruajtën.');
    } elseif (($_POST['act'] ?? '') === 'test_email') {
        $per = trim((string)($_POST['test_per'] ?? ''));
        $cfg = plat_smtp_konfig();
        $res = posta_dergo($cfg, $per, 'Test SMTP — Platforma Flota', '<p>Ky është një email testues nga platforma juaj.</p>', true);
        $pdo->prepare('INSERT INTO posta_e_derguar (per_email, subjekti, statusi, gabim) VALUES (?, ?, ?, ?)')
            ->execute([$per, 'Test SMTP — Platforma Flota', $res['ok'] ? 'derguar' : 'deshtoi', $res['arsye']]);
        plat_flash_vendos($res['ok'] ? 'ok' : 'err', $res['ok'] ? 'Emaili testues u dërgua!' : 'Dështoi: ' . $res['arsye']);
    }
    header('Location: posta.php', true, 303);
    exit;
}

$log = $pdo->query('SELECT * FROM posta_e_derguar ORDER BY id DESC LIMIT 50')->fetchAll();
plat_header('Posta SMTP', 'posta');
$csrf = h(plat_csrf_token());
?>
<div class="grid2">
    <div class="card">
        <h2>Konfigurimi SMTP (Brevo / Mailgun / Gmail)</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="act" value="ruaj_smtp">
            <div class="grid2">
                <div><label>SMTP Host</label><input name="smtp_host" value="<?= h(plat_cilesim_merr('smtp_host')) ?>" placeholder="smtp-relay.brevo.com"></div>
                <div><label>Porti</label><input name="smtp_port" type="number" value="<?= h(plat_cilesim_merr('smtp_port', '587')) ?>"></div>
                <div><label>User</label><input name="smtp_user" value="<?= h(plat_cilesim_merr('smtp_user')) ?>"></div>
                <div><label>Fjalëkalimi (lëre bosh për të mos e ndryshuar)</label><input name="smtp_pass" type="password"></div>
                <div><label>Email dërguesi</label><input name="smtp_nga_email" type="email" value="<?= h(plat_cilesim_merr('smtp_nga_email')) ?>"></div>
                <div>
                    <label>Enkriptimi</label>
                    <select name="smtp_enkriptim">
                        <?php foreach (['tls' => 'TLS (587)', 'ssl' => 'SSL (465)', '' => 'Pa enkriptim'] as $k => $lbl): ?>
                            <option value="<?= $k ?>" <?= plat_cilesim_merr('smtp_enkriptim', 'tls') === $k ? 'selected' : '' ?>><?= h($lbl) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>
            <label>Emri i dërguesit</label>
            <input name="smtp_nga_emri" value="<?= h(plat_cilesim_merr('smtp_nga_emri', 'Platforma Flota')) ?>">
            <button type="submit" class="btn" style="margin-top:14px">Ruaj SMTP</button>
        </form>
    </div>

    <div class="card">
        <h2>Testo dërgimin</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="act" value="test_email">
            <label>Dërgo email testues te</label>
            <input name="test_per" type="email" required placeholder="test@shembull.com">
            <button type="submit" class="btn ok" style="margin-top:12px">Dërgo test</button>
        </form>
    </div>
</div>

<div class="card">
    <h2>Regjistri i emaileve të dërguara</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Koha</th><th>Marrësi</th><th>Subjekti</th><th>Statusi</th><th>Shënim</th></tr></thead>
        <tbody>
        <?php foreach ($log as $l): ?>
            <tr>
                <td><?= h(date('d.m.Y H:i', strtotime($l['krijuar_me']))) ?></td>
                <td><?= h($l['per_email']) ?></td>
                <td><?= h($l['subjekti']) ?></td>
                <td><span class="pill <?= $l['statusi'] === 'derguar' ? 'aktiv' : 'mbyllur' ?>"><?= h($l['statusi']) ?></span></td>
                <td><?= h((string)$l['gabim']) ?></td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$log): ?><tr><td colspan="5">Nuk ka ende emaile të dërguara.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>
<?php
plat_footer();
