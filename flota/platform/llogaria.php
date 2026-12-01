<?php
/**
 * platform/llogaria.php — Llogaria e adminit të platformës + Audit log
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
require_once __DIR__ . '/_layout.php';

$admin = plat_kerko_hyrje();
$pdo = plat_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!plat_csrf_verifiko()) {
        plat_flash_vendos('err', 'CSRF i pavlefshëm.');
    } elseif (($_POST['act'] ?? '') === 'gjenero_rsa') {
        $resRsa = celes_gjenero_nese_mungon(dirname(__DIR__));
        plat_flash_vendos($resRsa['ok'] ? 'ok' : 'err', $resRsa['arsye']);
    } else {
        $aktuale = (string)($_POST['fjalekalim_aktual'] ?? '');
        $eRe = (string)($_POST['fjalekalim_ri'] ?? '');
        $konfirm = (string)($_POST['konfirmo'] ?? '');
        $st = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $st->execute([$admin['id']]);
        $u = $st->fetch();
        if (!$u || !password_verify($aktuale, (string)$u['fjalekalim_hash'])) {
            plat_flash_vendos('err', 'Fjalëkalimi aktual është i gabuar.');
        } elseif (strlen($eRe) < 6 || $eRe !== $konfirm) {
            plat_flash_vendos('err', 'Fjalëkalimi i ri duhet të ketë min 6 karaktere dhe të përputhet.');
        } else {
            $pdo->prepare('UPDATE users SET fjalekalim_hash = ? WHERE id = ?')->execute([password_hash($eRe, PASSWORD_DEFAULT), $admin['id']]);
            plat_audit('ndryshim_fjalekalimi', null, 'Admini ndryshoi fjalëkalimin');
            plat_flash_vendos('ok', 'Fjalëkalimi u ndryshua me sukses.');
        }
    }
    header('Location: llogaria.php', true, 303);
    exit;
}

$audit = $pdo->query('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100')->fetchAll();
plat_header('Llogaria & Audit', 'llogaria');
?>
<div class="grid2">
    <div class="card">
        <h2>Ndrysho fjalëkalimin</h2>
        <p style="color:#64748b">Llogaria: <strong><?= h($admin['email']) ?></strong></p>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= h(plat_csrf_token()) ?>">
            <label>Fjalëkalimi aktual</label><input name="fjalekalim_aktual" type="password" required>
            <label>Fjalëkalimi i ri</label><input name="fjalekalim_ri" type="password" required minlength="6">
            <label>Konfirmo fjalëkalimin e ri</label><input name="konfirmo" type="password" required minlength="6">
            <button type="submit" class="btn" style="margin-top:14px">Ruaj fjalëkalimin</button>
        </form>
    </div>
    <div class="card">
        <h2>Gjendja e çelësit RSA</h2>
        <?php $hasPriv = celes_privat() !== null; $hasPub = celes_publik() !== null; ?>
        <p>Çelësi privat (<code>licence/celes-privat.pem</code>): <strong><?= $hasPriv ? '✓ Gjendet (OK)' : '✕ Mungon' ?></strong></p>
        <p>Çelësi publik (<code>core/licenca-publik.pem</code>): <strong><?= $hasPub ? '✓ Gjendet (OK)' : '✕ Mungon' ?></strong></p>
        <?php if (!$hasPriv): ?>
            <form method="post" style="margin:10px 0">
                <input type="hidden" name="_csrf" value="<?= h(plat_csrf_token()) ?>">
                <input type="hidden" name="act" value="gjenero_rsa">
                <button type="submit" class="btn">Gjenero çelësat RSA 2048 tani</button>
            </form>
        <?php endif; ?>
        <p style="font-size:12.5px;color:#64748b">Mos e ndaj kurrë <code>celes-privat.pem</code>. Ai ruhet vetëm te platforma.</p>
    </div>
</div>

<div class="card">
    <h2>Regjistri i veprimeve të platformës (Audit)</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Koha</th><th>Admin</th><th>Veprimi</th><th>Detaje</th><th>IP</th></tr></thead>
        <tbody>
        <?php foreach ($audit as $a): ?>
            <tr>
                <td><?= h(date('d.m.Y H:i:s', strtotime($a['krijuar_me']))) ?></td>
                <td><?= h($a['user_email']) ?></td>
                <td><span class="pill prove"><?= h($a['veprimi']) ?></span></td>
                <td><?= h((string)$a['detaje']) ?></td>
                <td><code><?= h($a['ip']) ?></code></td>
            </tr>
        <?php endforeach; ?>
        </tbody>
    </table></div>
</div>
<?php
plat_footer();
