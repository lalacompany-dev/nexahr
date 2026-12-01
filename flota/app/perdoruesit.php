<?php
/**
 * app/perdoruesit.php — Menaxhimi i përdoruesve dhe roleve
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

$u = kerko_hyrje();
if (!ka_leje(['pronar', 'menaxher'])) {
    flash_vendos('err', 'Vetëm pronari ose menaxheri mund të menaxhojë përdoruesit.');
    header('Location: index.php', true, 302);
    exit;
}

$lista = db()->query('SELECT id, emri, email, roli, aktiv, telefon, hyrja_fundit FROM perdorues ORDER BY id ASC')->fetchAll();
app_header('Përdoruesit & Rolet', 'perdoruesit');
$csrf = h(csrf_token());
?>
<div class="grid2">
    <div class="card">
        <h2>Shto përdorues të ri</h2>
        <form method="post" action="dergo.php">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="veprimi" value="perdorues_shto">
            <input type="hidden" name="kthehu" value="perdoruesit.php">
            <label>Emri i plotë *</label><input name="emri" required>
            <label>Email *</label><input name="email" type="email" required>
            <label>Fjalëkalimi *</label><input name="fjalekalim" type="password" required minlength="6">
            <label>Roli</label>
            <select name="roli">
                <option value="perdorues">Përdorues / Shofer</option>
                <option value="operator">Operator</option>
                <option value="kontabilist">Kontabilist</option>
                <option value="menaxher">Menaxher</option>
                <option value="pronar">Pronar (i plotë)</option>
            </select>
            <label>Telefon</label><input name="telefon">
            <button type="submit" class="btn" style="margin-top:12px">+ Krijo përdoruesin</button>
        </form>
    </div>
    <div class="card">
        <h2>Përdoruesit e regjistruar</h2>
        <div class="tbl-wrap"><table>
            <thead><tr><th>Emri</th><th>Email</th><th>Roli</th><th>Statusi</th><th>Hyrja e fundit</th><th></th></tr></thead>
            <tbody>
            <?php foreach ($lista as $row): ?>
                <tr>
                    <td><strong><?= h($row['emri']) ?></strong></td>
                    <td><?= h($row['email']) ?></td>
                    <td><span class="pill"><?= h($row['roli']) ?></span></td>
                    <td><span class="pill <?= (int)$row['aktiv'] ? 'ok' : 'bad' ?>"><?= (int)$row['aktiv'] ? 'Aktiv' : 'Çaktivizuar' ?></span></td>
                    <td><?= $row['hyrja_fundit'] ? h(date('d.m.Y H:i', strtotime($row['hyrja_fundit']))) : '—' ?></td>
                    <td>
                        <?php if ((int)$row['id'] !== (int)$u['id']): ?>
                        <form method="post" action="dergo.php" style="display:inline">
                            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
                            <input type="hidden" name="veprimi" value="perdorues_status">
                            <input type="hidden" name="id" value="<?= (int)$row['id'] ?>">
                            <input type="hidden" name="aktiv" value="<?= (int)$row['aktiv'] ? 0 : 1 ?>">
                            <input type="hidden" name="kthehu" value="perdoruesit.php">
                            <button class="btn sec sm"><?= (int)$row['aktiv'] ? 'Çaktivizo' : 'Aktivizo' ?></button>
                        </form>
                        <?php endif; ?>
                    </td>
                </tr>
            <?php endforeach; ?>
            </tbody>
        </table></div>
    </div>
</div>
<?php
app_footer();
