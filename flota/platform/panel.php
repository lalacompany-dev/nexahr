<?php
/**
 * platform/panel.php — Përmbledhje: kompani, pagesa, statuse (§5.2)
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/core/bootstrap.php';
require_once __DIR__ . '/_layout.php';

$admin = plat_kerko_hyrje();
$pdo = plat_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!plat_csrf_verifiko()) {
        plat_flash_vendos('err', 'CSRF i pavlefshëm.');
        header('Location: panel.php', true, 303);
        exit;
    }
    $act = (string)($_POST['act'] ?? '');
    try {
        if ($act === 'kompani_re') {
            $firma = trim((string)($_POST['firma'] ?? ''));
            $domain = strtolower(trim((string)($_POST['domain_kryesor'] ?? '')));
            $plan = trim((string)($_POST['plan'] ?? 'basic'));
            $skadimi = trim((string)($_POST['data_skadimit'] ?? date('Y-m-d', strtotime('+1 month'))));
            $cmimi = (float)($_POST['cmimi_mujor'] ?? 0);
            $emailNj = trim((string)($_POST['email_njoftimesh'] ?? ''));
            if ($firma === '' || $domain === '') throw new RuntimeException('Firma dhe domaini kryesor janë të detyrueshëm.');
            $slugBase = slugify($firma);
            $slug = $slugBase;
            $i = 1;
            while ($pdo->query("SELECT COUNT(*) FROM companies WHERE slug = " . $pdo->quote($slug))->fetchColumn() > 0) {
                $slug = $slugBase . '-' . (++$i);
            }
            $st = $pdo->prepare('INSERT INTO companies (slug, firma, domain_kryesor, plan, statusi, data_fillimit, data_skadimit, cmimi_mujor, email_njoftimesh, telefon, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $slug,
                $firma,
                $domain,
                $plan,
                trim((string)($_POST['statusi'] ?? 'aktiv')),
                date('Y-m-d'),
                $skadimi,
                $cmimi,
                $emailNj,
                trim((string)($_POST['telefon'] ?? '')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            $cid = (int)$pdo->lastInsertId();
            plat_audit('kompani_re', $cid, "U shtua {$firma} ({$domain})");
            plat_flash_vendos('ok', "Kompania «{$firma}» u regjistrua. Tani mund të shkarkoni ZIP dhe licencën te Paketat.");
        } elseif ($act === 'status_ndrysho') {
            $cid = (int)$_POST['company_id'];
            $statusi = trim((string)$_POST['statusi']);
            if (!in_array($statusi, ['aktiv', 'provë', 'pezulluar', 'mbyllur'], true)) {
                throw new RuntimeException('Status i pavlefshëm.');
            }
            $pdo->prepare('UPDATE companies SET statusi = ? WHERE id = ?')->execute([$statusi, $cid]);
            plat_audit('status_kompanie', $cid, 'Statusi: ' . $statusi);
            plat_flash_vendos('ok', 'Statusi i kompanisë u përditësua.');
        } elseif ($act === 'pagese_shto') {
            $cid = (int)$_POST['company_id'];
            $shuma = (float)($_POST['shuma'] ?? 0);
            $muaj = max(1, (int)($_POST['muaj'] ?? 1));
            $comp = $pdo->prepare('SELECT * FROM companies WHERE id = ?');
            $comp->execute([$cid]);
            $c = $comp->fetch();
            if (!$c) throw new RuntimeException('Kompania nuk u gjet.');
            $baza = max($c['data_skadimit'], date('Y-m-d'));
            $dataRe = date('Y-m-d', strtotime($baza . " +{$muaj} month"));
            $pdo->prepare('INSERT INTO abonime (company_id, plan, shuma, data_pageses, muaj, data_skadimit_re, metoda, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$cid, $c['plan'], $shuma, date('Y-m-d'), $muaj, $dataRe, trim((string)($_POST['metoda'] ?? 'Bankë')), trim((string)($_POST['shenime'] ?? ''))]);
            $pdo->prepare('UPDATE companies SET data_skadimit = ?, statusi = ? WHERE id = ?')->execute([$dataRe, 'aktiv', $cid]);
            plat_audit('pagese_abonimi', $cid, "Pagesë {$shuma}, skadimi i ri {$dataRe}");
            plat_flash_vendos('ok', "Pagesa u regjistrua. Skadimi u shty deri më {$dataRe}.");
        }
    } catch (Throwable $e) {
        plat_flash_vendos('err', $e->getMessage());
    }
    header('Location: panel.php', true, 303);
    exit;
}

$companies = $pdo->query('SELECT * FROM companies ORDER BY id DESC')->fetchAll();
$plans = $pdo->query('SELECT * FROM plans WHERE aktiv = 1 ORDER BY cmimi_mujor ASC')->fetchAll();
$abonime = $pdo->query('SELECT a.*, c.firma FROM abonime a JOIN companies c ON c.id = a.company_id ORDER BY a.id DESC LIMIT 15')->fetchAll();

$aktive = count(array_filter($companies, fn($c) => $c['statusi'] === 'aktiv'));
$prove = count(array_filter($companies, fn($c) => $c['statusi'] === 'provë'));
$mrr = array_sum(array_map(fn($c) => $c['statusi'] === 'aktiv' ? (float)$c['cmimi_mujor'] : 0, $companies));

plat_header('Paneli i Platformës', 'panel');
$csrf = h(plat_csrf_token());
?>
<div class="kpis">
    <div class="kpi"><div class="lbl">Kompani totale</div><div class="val"><?= count($companies) ?></div></div>
    <div class="kpi"><div class="lbl">Aktive</div><div class="val"><?= $aktive ?></div></div>
    <div class="kpi"><div class="lbl">Në provë</div><div class="val"><?= $prove ?></div></div>
    <div class="kpi"><div class="lbl">Të ardhura mujore (MRR)</div><div class="val"><?= number_format($mrr, 2) ?> €</div></div>
</div>

<div class="grid2">
    <div class="card">
        <h2>Kompani e re</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="act" value="kompani_re">
            <div class="grid2">
                <div><label>Firma *</label><input name="firma" required placeholder="Lala Holding"></div>
                <div><label>Domain kryesor *</label><input name="domain_kryesor" required placeholder="flota.lalaholding.com"></div>
                <div>
                    <label>Plani</label>
                    <select name="plan">
                        <?php foreach ($plans as $p): ?>
                            <option value="<?= h($p['kodi']) ?>"><?= h($p['emri']) ?> (<?= number_format((float)$p['cmimi_mujor'], 0) ?> €/muaj)</option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div>
                    <label>Statusi</label>
                    <select name="statusi"><option value="aktiv">Aktiv</option><option value="provë">Provë</option></select>
                </div>
                <div><label>Data e skadimit *</label><input name="data_skadimit" type="date" required value="<?= date('Y-m-d', strtotime('+1 year')) ?>"></div>
                <div><label>Çmimi mujor (€)</label><input name="cmimi_mujor" type="number" step="0.01" value="59"></div>
                <div><label>Email njoftimesh</label><input name="email_njoftimesh" type="email"></div>
                <div><label>Telefon</label><input name="telefon"></div>
            </div>
            <label>Shënime</label><textarea name="shenime" rows="2"></textarea>
            <button type="submit" class="btn" style="margin-top:12px">+ Krijo kompaninë</button>
        </form>
    </div>

    <div class="card">
        <h2>Regjistro pagesë abonimi</h2>
        <form method="post">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="act" value="pagese_shto">
            <label>Kompania *</label>
            <select name="company_id" required>
                <?php foreach ($companies as $c): ?>
                    <option value="<?= (int)$c['id'] ?>"><?= h($c['firma'] . ' (' . $c['domain_kryesor'] . ')') ?></option>
                <?php endforeach; ?>
            </select>
            <div class="grid3">
                <div><label>Shuma (€)</label><input name="shuma" type="number" step="0.01" required value="59"></div>
                <div><label>Muaj shtyrje</label><input name="muaj" type="number" min="1" value="1"></div>
                <div><label>Metoda</label><select name="metoda"><option>Bankë</option><option>Cash</option><option>Kartë</option></select></div>
            </div>
            <label>Shënime</label><input name="shenime" placeholder="Nr. fature ose referencë">
            <button type="submit" class="btn ok" style="margin-top:12px">Regjistro pagesën & Shty skadimin</button>
        </form>
    </div>
</div>

<div class="card">
    <h2>Kompanitë e regjistruara</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Firma</th><th>Domain</th><th>Plani</th><th>Skadimi</th><th>Statusi</th><th>Paketa & Licenca</th></tr></thead>
        <tbody>
        <?php foreach ($companies as $c):
            $stCls = $c['statusi'] === 'provë' ? 'prove' : $c['statusi'];
            ?>
            <tr>
                <td><strong><?= h($c['firma']) ?></strong><br><small style="color:#64748b"><?= h($c['slug']) ?></small></td>
                <td><code><?= h($c['domain_kryesor']) ?></code></td>
                <td><?= h($c['plan']) ?> (<?= number_format((float)$c['cmimi_mujor'], 0) ?> €)</td>
                <td><?= h(date('d.m.Y', strtotime($c['data_skadimit']))) ?></td>
                <td>
                    <form method="post" style="display:inline-flex;gap:6px;align-items:center">
                        <input type="hidden" name="_csrf" value="<?= $csrf ?>">
                        <input type="hidden" name="act" value="status_ndrysho">
                        <input type="hidden" name="company_id" value="<?= (int)$c['id'] ?>">
                        <select name="statusi" onchange="this.form.submit()" style="width:auto;padding:4px 8px">
                            <?php foreach (['aktiv', 'provë', 'pezulluar', 'mbyllur'] as $stOpt): ?>
                                <option value="<?= $stOpt ?>" <?= $c['statusi'] === $stOpt ? 'selected' : '' ?>><?= h($stOpt) ?></option>
                            <?php endforeach; ?>
                        </select>
                        <span class="pill <?= h($stCls) ?>"><?= h($c['statusi']) ?></span>
                    </form>
                </td>
                <td style="white-space:nowrap">
                    <a class="btn sm" href="paketa.php?shkarko_zip=<?= (int)$c['id'] ?>">⬇ ZIP</a>
                    <a class="btn sec sm" href="paketa.php?gjenero_licence=<?= (int)$c['id'] ?>">🔑 Licenca</a>
                </td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$companies): ?><tr><td colspan="6">Asnjë kompani e regjistruar ende.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>

<div class="card">
    <h2>Pagesat e fundit të abonimeve</h2>
    <div class="tbl-wrap"><table>
        <thead><tr><th>Data</th><th>Kompania</th><th>Muaj</th><th>Shuma</th><th>Skadimi i ri</th><th>Metoda</th></tr></thead>
        <tbody>
        <?php foreach ($abonime as $a): ?>
            <tr>
                <td><?= h(date('d.m.Y', strtotime($a['data_pageses']))) ?></td>
                <td><strong><?= h($a['firma']) ?></strong></td>
                <td><?= (int)$a['muaj'] ?></td>
                <td><?= number_format((float)$a['shuma'], 2) ?> €</td>
                <td><?= h(date('d.m.Y', strtotime($a['data_skadimit_re']))) ?></td>
                <td><?= h($a['metoda']) ?></td>
            </tr>
        <?php endforeach; ?>
        <?php if (!$abonime): ?><tr><td colspan="6">Nuk ka ende pagesa.</td></tr><?php endif; ?>
        </tbody>
    </table></div>
</div>
<?php
plat_footer();
