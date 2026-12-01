<?php
/**
 * platform/paketa.php — Krijimi i ZIP-it + Kodit + Licencës (.key) (§5.2)
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
require_once dirname(__DIR__) . '/core/paketa.php';
require_once __DIR__ . '/_layout.php';

plat_kerko_hyrje();
$pdo = plat_db();

// 1) Shkarkim i drejtpërdrejtë i ZIP-it të klientit
if (isset($_GET['shkarko_zip'])) {
    $cid = (int)$_GET['shkarko_zip'];
    $st = $pdo->prepare('SELECT * FROM companies WHERE id = ? LIMIT 1');
    $st->execute([$cid]);
    $company = $st->fetch();
    if (!$company) {
        plat_flash_vendos('err', 'Kompania nuk u gjet.');
        header('Location: paketa.php', true, 302);
        exit;
    }
    $res = paketa_krijo($pdo, $company);
    if (!$res['ok']) {
        plat_flash_vendos('err', 'Krijimi i paketës ZIP dështoi: ' . $res['arsye']);
        header('Location: paketa.php', true, 302);
        exit;
    }
    plat_audit('shkarko_zip', $cid, $res['zip_emri'] . ' (' . $res['metoda'] . ')');
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="' . $res['zip_emri'] . '"');
    header('Content-Length: ' . filesize($res['zip_path']));
    readfile($res['zip_path']);
    if (!empty($res['tmp_dir'])) {
        zip_pastro($res['tmp_dir']);
    }
    exit;
}

// 2) Shkarkim i skedarit licenca.key të gjeneruar
if (isset($_GET['shkarko_key'])) {
    $cid = (int)$_GET['shkarko_key'];
    $st = $pdo->prepare('SELECT * FROM companies WHERE id = ? LIMIT 1');
    $st->execute([$cid]);
    $company = $st->fetch();
    if (!$company) {
        plat_flash_vendos('err', 'Kompania nuk u gjet.');
        header('Location: paketa.php', true, 302);
        exit;
    }
    $mjeteMap = ['basic' => 15, 'pro' => 75, 'enterprise' => 500];
    $mjete = $mjeteMap[$company['plan']] ?? 50;
    $keyData = licence_krijo([
        'firma' => $company['firma'],
        'domain' => $company['domain_kryesor'],
        'plan' => $company['plan'],
        'krijuar' => date('Y-m-d'),
        'skadon' => $company['data_skadimit'],
        'mjete' => $mjete,
    ]);
    if ($keyData === '') {
        plat_flash_vendos('err', 'Çelësi privat (licence/celes-privat.pem) mungon!');
        header('Location: paketa.php', true, 302);
        exit;
    }
    plat_audit('shkarko_licence', $cid, 'Shkarkim licenca.key për ' . $company['domain_kryesor']);
    $fname = 'lala-' . $company['slug'] . '.key';
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . $fname . '"');
    echo $keyData . "\n";
    exit;
}

// 3) Gjenerim & shfaqje e licencës + kodit
$licencaShfaq = null;
if (isset($_GET['gjenero_licence'])) {
    $cid = (int)$_GET['gjenero_licence'];
    $st = $pdo->prepare('SELECT * FROM companies WHERE id = ? LIMIT 1');
    $st->execute([$cid]);
    $company = $st->fetch();
    if ($company) {
        $mjeteMap = ['basic' => 15, 'pro' => 75, 'enterprise' => 500];
        $mjete = $mjeteMap[$company['plan']] ?? 50;
        $dite = max(1, (int)round((strtotime($company['data_skadimit']) - strtotime(date('Y-m-d'))) / 86400));
        $kodi = aktivizim_krijo($pdo, $cid, $company['domain_kryesor'], $dite, $mjete);
        $keyData = licence_krijo([
            'firma' => $company['firma'],
            'domain' => $company['domain_kryesor'],
            'plan' => $company['plan'],
            'krijuar' => date('Y-m-d'),
            'skadon' => $company['data_skadimit'],
            'mjete' => $mjete,
        ]);
        $licencaShfaq = [
            'company' => $company,
            'kodi' => aktivizim_formato($kodi),
            'key' => $keyData,
        ];
        plat_audit('gjenero_licence', $cid, 'Gjeneruar .key dhe kod për ' . $company['domain_kryesor']);
    }
}

$companies = $pdo->query('SELECT * FROM companies ORDER BY id DESC')->fetchAll();
$kodet = $pdo->query('SELECT l.*, c.firma FROM licenca_aktivizim l LEFT JOIN companies c ON c.id = l.company_id ORDER BY l.krijuar_me DESC LIMIT 30')->fetchAll();

plat_header('Paketat ZIP & Licencat', 'paketa');
?>
<?php if ($licencaShfaq): ?>
<div class="card" style="border-color:#93c5fd;background:#eff6ff">
    <h2>Licenca e gjeneruar — <?= h($licencaShfaq['company']['firma']) ?></h2>
    <p><strong>Domain:</strong> <code><?= h($licencaShfaq['company']['domain_kryesor']) ?></code> ·
       <strong>Skadon:</strong> <?= h($licencaShfaq['company']['data_skadimit']) ?> ·
       <strong>Kodi:</strong> <code><?= h($licencaShfaq['kodi']) ?></code></p>
    <?php if ($licencaShfaq['key'] === ''): ?>
        <div class="flash err">Kujdes: <code>licence/celes-privat.pem</code> nuk u gjet, prandaj nënshkrimi dështoi.</div>
    <?php else: ?>
        <textarea rows="3" readonly onclick="this.select()"><?= h($licencaShfaq['key']) ?></textarea>
        <div style="margin-top:10px;display:flex;gap:10px">
            <a class="btn ok" href="paketa.php?shkarko_key=<?= (int)$licencaShfaq['company']['id'] ?>">⬇ Shkarko licenca.key</a>
            <a class="btn" href="paketa.php?shkarko_zip=<?= (int)$licencaShfaq['company']['id'] ?>">⬇ Shkarko ZIP-in e klientit</a>
        </div>
    <?php endif; ?>
</div>
<?php endif; ?>

<div class="card">
    <h2>Paketat & Licencat për çdo kompani</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Firma</th><th>Domain</th><th>Plani</th><th>Skadimi</th><th>Statusi</th><th>Veprime</th></tr></thead>
        <tbody>
        <?php foreach ($companies as $c): ?>
            <tr>
                <td><strong><?= h($c['firma']) ?></strong></td>
                <td><code><?= h($c['domain_kryesor']) ?></code></td>
                <td><?= h($c['plan']) ?></td>
                <td><?= h(date('d.m.Y', strtotime($c['data_skadimit']))) ?></td>
                <td><span class="pill <?= h($c['statusi'] === 'provë' ? 'prove' : $c['statusi']) ?>"><?= h($c['statusi']) ?></span></td>
                <td style="white-space:nowrap">
                    <a class="btn sm" href="paketa.php?shkarko_zip=<?= (int)$c['id'] ?>">⬇ ZIP</a>
                    <a class="btn sec sm" href="paketa.php?gjenero_licence=<?= (int)$c['id'] ?>">🔑 Licenca</a>
                    <a class="btn ok sm" href="paketa.php?shkarko_key=<?= (int)$c['id'] ?>">⬇ .key</a>
                </td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$companies): ?><tr><td colspan="6">Regjistroni fillimisht një kompani te Paneli.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>

<div class="card">
    <h2>Kodet e fundit të aktivizimit (12-karakteresh)</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Kodi</th><th>Kompania</th><th>Domain</th><th>Ditë / Mjete</th><th>Gjendja</th></tr></thead>
        <tbody>
        <?php foreach ($kodet as $k): ?>
            <tr>
                <td><code><?= h(aktivizim_formato((string)$k['kodi'])) ?></code></td>
                <td><?= h((string)($k['firma'] ?? '—')) ?></td>
                <td><code><?= h($k['domain']) ?></code></td>
                <td><?= (int)$k['dite'] ?> ditë · <?= (int)$k['mjete'] ?> mjete</td>
                <td><?= $k['perdorur_me'] ? 'Përdorur më ' . h(date('d.m.Y H:i', strtotime($k['perdorur_me']))) : '<span class="pill aktiv">I lirë</span>' ?></td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$kodet): ?><tr><td colspan="5">Asnjë kod i gjeneruar ende.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>
<?php
plat_footer();
