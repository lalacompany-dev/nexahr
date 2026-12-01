<?php
/**
 * app/index.php — PANELI I FLOTËS (§2.1 & §8: switch ($tab))
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

$u = kerko_hyrje();
$pdo = db();
$tab = trim((string)($_GET['tab'] ?? 'paneli'));
$csrf = h(csrf_token());

$mjeteList = $pdo->query('SELECT * FROM mjete ORDER BY targa ASC')->fetchAll();
$mjeteMap = [];
foreach ($mjeteList as $m) {
    $mjeteMap[(int)$m['id']] = $m;
}

$diteParaprak = (int)cilesim_merr('dite_paraprak', '30');
$diteUrgjent = (int)cilesim_merr('dite_urgjent', '7');

$tituj = [
    'paneli' => 'Paneli kryesor',
    'mjetet' => 'Mjetet e flotës',
    'dokumente' => 'Dokumentet e mjeteve',
    'taksa' => 'Taksa & Kolaudime',
    'shpenzime' => 'Shpenzimet operative',
    'furnizime' => 'Furnizimet me karburant',
    'servise' => 'Serviset e kryera',
    'intervale' => 'Intervalet e servisit',
    'flete' => 'Fletët e udhëtimit',
    'kupona' => 'Kuponat',
    'kalendari' => 'Kalendari i skadencave',
    'statistika' => 'Statistika & Konsumi',
];

$titulli = $tituj[$tab] ?? 'Paneli kryesor';
app_header($titulli, $tab);

// Helper dropdown mjetesh
function mjet_select(array $mjeteList, bool $optional = false): string {
    $out = '<select name="mjet_id"' . ($optional ? '' : ' required') . '>';
    if ($optional) $out .= '<option value="">— Pa mjet specifik —</option>';
    foreach ($mjeteList as $m) {
        $out .= '<option value="' . (int)$m['id'] . '">' . h($m['targa'] . ' — ' . trim($m['marka'] . ' ' . $m['modeli'])) . '</option>';
    }
    return $out . '</select>';
}

switch ($tab) {
    // =========================================================================
    case 'mjetet':
        $kerko = trim((string)($_GET['q'] ?? ''));
        $filtruar = array_filter($mjeteList, function ($m) use ($kerko) {
            if ($kerko === '') return true;
            $hay = strtolower($m['targa'] . ' ' . $m['marka'] . ' ' . $m['modeli'] . ' ' . $m['perdoruesi']);
            return str_contains($hay, strtolower($kerko));
        });
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Shto mjet të ri</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>">
                    <input type="hidden" name="veprimi" value="mjet_shto">
                    <input type="hidden" name="kthehu" value="index.php?tab=mjetet">
                    <div class="grid2">
                        <div><label>Targa *</label><input name="targa" required placeholder="AA 123 BB"></div>
                        <div><label>Statusi</label><select name="statusi"><option value="aktiv">Aktiv</option><option value="ne_servis">Në servis</option><option value="joaktiv">Joaktiv</option></select></div>
                        <div><label>Marka</label><input name="marka" placeholder="Mercedes-Benz"></div>
                        <div><label>Modeli</label><input name="modeli" placeholder="Sprinter"></div>
                        <div><label>Viti</label><input name="viti" type="number" min="1970" max="2035"></div>
                        <div><label>Karburanti</label><select name="karburanti"><option>Naftë</option><option>Benzinë</option><option>Gaz/Benzinë</option><option>Hibrid</option><option>Elektrik</option></select></div>
                        <div><label>Kilometrat aktuale</label><input name="km_aktuale" type="number" min="0" value="0"></div>
                        <div><label>Përdoruesi / Shoferi</label><input name="perdoruesi" placeholder="Emri i shoferit"></div>
                        <div><label>Nr. Shasie (VIN)</label><input name="shasi"></div>
                        <div><label>Ngjyra</label><input name="ngjyra"></div>
                    </div>
                    <label>Shënime</label><textarea name="shenime" rows="2"></textarea>
                    <button type="submit" class="btn" style="margin-top:12px">+ Shto mjetin</button>
                </form>
            </div>
            <div class="card">
                <h2>Kërko në flotë (<?= count($mjeteList) ?> mjete)</h2>
                <form method="get" style="display:flex;gap:8px;margin-bottom:14px">
                    <input type="hidden" name="tab" value="mjetet">
                    <input name="q" value="<?= h($kerko) ?>" placeholder="Kërko sipas targës, markës, shoferit...">
                    <button type="submit" class="btn">Kërko</button>
                </form>
                <div class="tbl-wrap">
                    <table>
                        <thead><tr><th>Targa</th><th>Mjeti</th><th>Km</th><th>Shoferi</th><th>Statusi</th><th></th></tr></thead>
                        <tbody>
                        <?php foreach ($filtruar as $m): ?>
                            <tr>
                                <td><strong><a href="raport.php?mjet_id=<?= (int)$m['id'] ?>" style="color:var(--p);text-decoration:none"><?= h($m['targa']) ?></a></strong></td>
                                <td><?= h(trim($m['marka'] . ' ' . $m['modeli'])) ?> <?= $m['viti'] ? '(' . (int)$m['viti'] . ')' : '' ?></td>
                                <td><?= number_format((int)$m['km_aktuale']) ?> km</td>
                                <td><?= h($m['perdoruesi'] ?: '—') ?></td>
                                <td><span class="pill <?= $m['statusi'] === 'aktiv' ? 'ok' : ($m['statusi'] === 'ne_servis' ? 'warn' : 'bad') ?>"><?= h($m['statusi']) ?></span></td>
                                <td>
                                    <?php if (ka_leje(['pronar', 'menaxher'])): ?>
                                    <form method="post" action="dergo.php" onsubmit="return confirm('Të fshihet mjeti <?= h($m['targa']) ?>?')" style="display:inline">
                                        <input type="hidden" name="_csrf" value="<?= $csrf ?>">
                                        <input type="hidden" name="veprimi" value="mjet_fshi">
                                        <input type="hidden" name="id" value="<?= (int)$m['id'] ?>">
                                        <input type="hidden" name="kthehu" value="index.php?tab=mjetet">
                                        <button class="btn del sm">Fshi</button>
                                    </form>
                                    <?php endif; ?>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                        <?php if (!$filtruar): ?><tr><td colspan="6" style="color:var(--mut)">Nuk u gjet asnjë mjet.</td></tr><?php endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'dokumente':
        $rows = $pdo->query('SELECT d.*, m.targa FROM dokumente d JOIN mjete m ON m.id = d.mjet_id ORDER BY d.data_skadimit ASC')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Regjistro dokument</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>">
                    <input type="hidden" name="veprimi" value="dokument_shto">
                    <input type="hidden" name="kthehu" value="index.php?tab=dokumente">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <div class="grid2">
                        <div><label>Lloji *</label><select name="lloji"><option>Siguracion TPL</option><option>Kasko</option><option>Leje Qarkullimi</option><option>Karton Jeshil</option><option>Licencë Transporti</option><option>Tjetër</option></select></div>
                        <div><label>Nr. Dokumenti</label><input name="nr_dokumenti"></div>
                        <div><label>Data e lëshimit</label><input name="data_leshimit" type="date"></div>
                        <div><label>Data e skadimit *</label><input name="data_skadimit" type="date" required></div>
                        <div><label>Institucioni / Siguruesi</label><input name="institucioni"></div>
                        <div><label>Kosto</label><input name="kosto" type="number" step="0.01" value="0"></div>
                    </div>
                    <label>Shënime</label><textarea name="shenime" rows="2"></textarea>
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj dokumentin</button>
                </form>
            </div>
            <div class="card">
                <h2>Lista e dokumenteve</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Targa</th><th>Lloji</th><th>Nr.</th><th>Skadimi</th><th>Gjendja</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): $d = dite_deri($r['data_skadimit']); ?>
                        <tr>
                            <td><strong><?= h($r['targa']) ?></strong></td>
                            <td><?= h($r['lloji']) ?></td>
                            <td><?= h($r['nr_dokumenti'] ?: '—') ?></td>
                            <td><?= h(format_data($r['data_skadimit'])) ?></td>
                            <td><span class="pill <?= $d <= $diteUrgjent ? 'bad' : ($d <= $diteParaprak ? 'warn' : 'ok') ?>"><?= $d < 0 ? 'Skaduar (' . abs($d) . 'd)' : $d . ' ditë' ?></span></td>
                            <td>
                                <form method="post" action="dergo.php" onsubmit="return confirm('Të fshihet?')" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="dokument_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=dokumente">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (!$rows): ?><tr><td colspan="6">Asnjë dokument i regjistruar.</td></tr><?php endif; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'taksa':
        $rows = $pdo->query('SELECT t.*, m.targa FROM taksa_kolaudime t JOIN mjete m ON m.id = t.mjet_id ORDER BY t.data_skadimit ASC')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Regjistro Taksë / Kolaudim</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="taksa_shto"><input type="hidden" name="kthehu" value="index.php?tab=taksa">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <div class="grid2">
                        <div><label>Lloji *</label><select name="lloji"><option>Kolaudim (Kontroll Teknik)</option><option>Taksë Rrugore / Qarkullimi</option><option>Tahograf</option><option>Tjetër</option></select></div>
                        <div><label>Statusi</label><select name="statusi"><option value="paguar">Paguar</option><option value="ne_pritje">Në pritje</option></select></div>
                        <div><label>Data e pagesës *</label><input name="data_pageses" type="date" required value="<?= date('Y-m-d') ?>"></div>
                        <div><label>Data e skadimit *</label><input name="data_skadimit" type="date" required></div>
                        <div><label>Shuma</label><input name="shuma" type="number" step="0.01" value="0"></div>
                    </div>
                    <label>Shënime</label><textarea name="shenime" rows="2"></textarea>
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj</button>
                </form>
            </div>
            <div class="card">
                <h2>Taksa & Kolaudime</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Targa</th><th>Lloji</th><th>Pagesa</th><th>Skadimi</th><th>Shuma</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): $d = dite_deri($r['data_skadimit']); ?>
                        <tr>
                            <td><strong><?= h($r['targa']) ?></strong></td>
                            <td><?= h($r['lloji']) ?></td>
                            <td><?= h(format_data($r['data_pageses'])) ?></td>
                            <td><span class="pill <?= $d <= $diteUrgjent ? 'bad' : ($d <= $diteParaprak ? 'warn' : 'ok') ?>"><?= h(format_data($r['data_skadimit'])) ?></span></td>
                            <td><?= h(format_leke($r['shuma'])) ?></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="taksa_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=taksa">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (!$rows): ?><tr><td colspan="6">Asnjë regjistrim.</td></tr><?php endif; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'shpenzime':
        $rows = $pdo->query('SELECT s.*, m.targa FROM shpenzime s LEFT JOIN mjete m ON m.id = s.mjet_id ORDER BY s.data_shpenzimit DESC LIMIT 200')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Shto shpenzim</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="shpenzim_shto"><input type="hidden" name="kthehu" value="index.php?tab=shpenzime">
                    <label>Mjeti (opsionale)</label><?= mjet_select($mjeteList, true) ?>
                    <div class="grid2">
                        <div><label>Kategoria</label><select name="kategoria"><option>Pjesë këmbimi</option><option>Goma</option><option>Larje</option><option>Autostradë / Parkim</option><option>Gjobë</option><option>Tjetër</option></select></div>
                        <div><label>Data *</label><input name="data_shpenzimit" type="date" required value="<?= date('Y-m-d') ?>"></div>
                        <div><label>Shuma *</label><input name="shuma" type="number" step="0.01" required></div>
                        <div><label>Nr. Fature</label><input name="nr_fature"></div>
                    </div>
                    <label>Përshkrimi *</label><input name="pershkrimi" required>
                    <label>Furnitori</label><input name="furnitori">
                    <button type="submit" class="btn" style="margin-top:12px">+ Regjistro shpenzimin</button>
                </form>
            </div>
            <div class="card">
                <h2>Shpenzimet e fundit</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Data</th><th>Mjeti</th><th>Kategoria</th><th>Përshkrimi</th><th>Shuma</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): ?>
                        <tr>
                            <td><?= h(format_data($r['data_shpenzimit'])) ?></td>
                            <td><?= h($r['targa'] ?: 'Përgjithshëm') ?></td>
                            <td><?= h($r['kategoria']) ?></td>
                            <td><?= h($r['pershkrimi']) ?></td>
                            <td><strong><?= h(format_leke($r['shuma'])) ?></strong></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="shpenzim_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=shpenzime">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'furnizime':
        $rows = $pdo->query('SELECT f.*, m.targa FROM furnizime f JOIN mjete m ON m.id = f.mjet_id ORDER BY f.data_furnizimit DESC, f.id DESC LIMIT 200')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Regjistro furnizim karburanti</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="furnizim_shto"><input type="hidden" name="kthehu" value="index.php?tab=furnizime">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <div class="grid2">
                        <div><label>Data *</label><input name="data_furnizimit" type="date" required value="<?= date('Y-m-d') ?>"></div>
                        <div><label>Karburanti</label><select name="karburanti"><option>Naftë</option><option>Benzinë</option><option>Gaz</option><option>AdBlue</option></select></div>
                        <div><label>Litra *</label><input name="litra" type="number" step="0.01" required></div>
                        <div><label>Çmimi / litër</label><input name="cmimi_liter" type="number" step="0.01"></div>
                        <div><label>Shuma totale</label><input name="shuma" type="number" step="0.01" placeholder="Llogaritet automatikisht"></div>
                        <div><label>Km në momentin e furnizimit</label><input name="km_ne_furnizim" type="number" min="0"></div>
                        <div><label>Stacioni</label><input name="stacioni" placeholder="p.sh. Kastrati"></div>
                        <div><label>Shoferi</label><input name="shoferi"></div>
                    </div>
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj furnizimin</button>
                </form>
            </div>
            <div class="card">
                <h2>Furnizimet e fundit</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Data</th><th>Targa</th><th>Litra</th><th>Shuma</th><th>Km</th><th>Stacioni</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): ?>
                        <tr>
                            <td><?= h(format_data($r['data_furnizimit'])) ?></td>
                            <td><strong><?= h($r['targa']) ?></strong></td>
                            <td><?= number_format((float)$r['litra'], 2) ?> L</td>
                            <td><?= h(format_leke($r['shuma'])) ?></td>
                            <td><?= number_format((int)$r['km_ne_furnizim']) ?></td>
                            <td><?= h($r['stacioni'] ?: '—') ?></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="furnizim_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=furnizime">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'servise':
        $rows = $pdo->query('SELECT s.*, m.targa FROM servise s JOIN mjete m ON m.id = s.mjet_id ORDER BY s.data_servisit DESC LIMIT 200')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Regjistro servis</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="servis_shto"><input type="hidden" name="kthehu" value="index.php?tab=servise">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <div class="grid2">
                        <div><label>Lloji</label><select name="lloji"><option>Periodik (Vaj + Filtra)</option><option>Frena</option><option>Goma</option><option>Motor / Transmision</option><option>Elektrike</option><option>Tjetër</option></select></div>
                        <div><label>Data *</label><input name="data_servisit" type="date" required value="<?= date('Y-m-d') ?>"></div>
                        <div><label>Km në servis</label><input name="km_servisit" type="number" min="0"></div>
                        <div><label>Kosto</label><input name="kosto" type="number" step="0.01" value="0"></div>
                    </div>
                    <label>Përshkrimi i punimeve</label><input name="pershkrimi" required>
                    <label>Oficina / Servisi</label><input name="servisi_emri">
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj servisin</button>
                </form>
            </div>
            <div class="card">
                <h2>Historiku i serviseve</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Data</th><th>Targa</th><th>Lloji</th><th>Përshkrimi</th><th>Km</th><th>Kosto</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): ?>
                        <tr>
                            <td><?= h(format_data($r['data_servisit'])) ?></td>
                            <td><strong><?= h($r['targa']) ?></strong></td>
                            <td><?= h($r['lloji']) ?></td>
                            <td><?= h($r['pershkrimi']) ?></td>
                            <td><?= number_format((int)$r['km_servisit']) ?></td>
                            <td><?= h(format_leke($r['kosto'])) ?></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="servis_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=servise">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'intervale':
        $rows = $pdo->query('SELECT i.*, m.targa, m.km_aktuale FROM intervale_servisi i JOIN mjete m ON m.id = i.mjet_id ORDER BY i.id DESC')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Planifiko interval servisi</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="interval_shto"><input type="hidden" name="kthehu" value="index.php?tab=intervale">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <label>Lloji i servisit *</label><input name="lloji" required placeholder="Ndërrim vaji dhe filtrash">
                    <div class="grid2">
                        <div><label>Intervali (km)</label><input name="interval_km" type="number" value="10000"></div>
                        <div><label>Intervali (muaj)</label><input name="interval_muaj" type="number" value="12"></div>
                        <div><label>Km në servisin e fundit</label><input name="km_fundit" type="number" value="0"></div>
                        <div><label>Data e servisit të fundit</label><input name="data_fundit" type="date" value="<?= date('Y-m-d') ?>"></div>
                    </div>
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj intervalin</button>
                </form>
            </div>
            <div class="card">
                <h2>Gjendja e intervaleve</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Targa</th><th>Lloji</th><th>Km aktual / Kufiri</th><th>Gjendja</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r):
                        $targetKm = (int)$r['km_fundit'] + (int)$r['interval_km'];
                        $mbeturKm = $targetKm - (int)$r['km_aktuale'];
                        ?>
                        <tr>
                            <td><strong><?= h($r['targa']) ?></strong></td>
                            <td><?= h($r['lloji']) ?></td>
                            <td><?= number_format((int)$r['km_aktuale']) ?> / <?= number_format($targetKm) ?> km</td>
                            <td><span class="pill <?= $mbeturKm <= 0 ? 'bad' : ($mbeturKm <= 1000 ? 'warn' : 'ok') ?>"><?= $mbeturKm <= 0 ? 'Kaluar me ' . abs($mbeturKm) . ' km' : 'Edhe ' . number_format($mbeturKm) . ' km' ?></span></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="interval_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=intervale">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'flete':
        $rows = $pdo->query('SELECT f.*, m.targa FROM flete_udhetimi f JOIN mjete m ON m.id = f.mjet_id ORDER BY f.data_nisjes DESC LIMIT 200')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Hap fletë udhëtimi</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="flete_shto"><input type="hidden" name="kthehu" value="index.php?tab=flete">
                    <label>Mjeti *</label><?= mjet_select($mjeteList) ?>
                    <div class="grid2">
                        <div><label>Nr. Flete (bosh = auto)</label><input name="nr_flete" placeholder="FU-<?= date('Ymd') ?>"></div>
                        <div><label>Shoferi *</label><input name="shoferi" required></div>
                        <div><label>Nisja *</label><input name="nisja" required placeholder="Tiranë"></div>
                        <div><label>Destinacioni *</label><input name="destinacioni" required placeholder="Durrës"></div>
                        <div><label>Data/Ora e nisjes</label><input name="data_nisjes" type="datetime-local" value="<?= date('Y-m-d\TH:i') ?>"></div>
                        <div><label>Km në nisje</label><input name="km_nisje" type="number" min="0" value="0"></div>
                    </div>
                    <label>Qëllimi i udhëtimit</label><input name="qellimi" placeholder="Shpërndarje mallrash">
                    <button type="submit" class="btn" style="margin-top:12px">+ Krijo fletën</button>
                </form>
            </div>
            <div class="card">
                <h2>Fletët e udhëtimit</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Nr.</th><th>Targa</th><th>Itinerari</th><th>Shoferi</th><th>Km</th><th>Veprime</th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): ?>
                        <tr>
                            <td><strong><?= h($r['nr_flete']) ?></strong><br><small><?= h(format_data($r['data_nisjes'])) ?></small></td>
                            <td><?= h($r['targa']) ?></td>
                            <td><?= h($r['nisja']) ?> → <?= h($r['destinacioni']) ?></td>
                            <td><?= h($r['shoferi']) ?></td>
                            <td><?= (int)$r['km_nisje'] ?><?= $r['km_mberritje'] !== null ? ' → ' . (int)$r['km_mberritje'] : ' (në udhëtim)' ?></td>
                            <td style="white-space:nowrap">
                                <a class="btn sec sm" href="flete_print.php?id=<?= (int)$r['id'] ?>" target="_blank">Printo</a>
                                <?php if ($r['statusi'] !== 'perfunduar'): ?>
                                    <form method="post" action="dergo.php" style="display:inline-flex;gap:4px">
                                        <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="flete_mbyll"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=flete">
                                        <input name="km_mberritje" type="number" min="<?= (int)$r['km_nisje'] ?>" placeholder="Km" style="width:76px;padding:4px 6px" required>
                                        <button class="btn sm">Mbyll</button>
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
        break;

    // =========================================================================
    case 'kupona':
        $rows = $pdo->query('SELECT k.*, m.targa FROM kupona k LEFT JOIN mjete m ON m.id = k.mjet_id ORDER BY k.data_kuponit DESC LIMIT 200')->fetchAll();
        ?>
        <div class="grid2">
            <div class="card">
                <h2>Regjistro kupon</h2>
                <form method="post" action="dergo.php">
                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="kupon_shto"><input type="hidden" name="kthehu" value="index.php?tab=kupona">
                    <label>Mjeti (opsionale)</label><?= mjet_select($mjeteList, true) ?>
                    <div class="grid2">
                        <div><label>Nr. Kuponi *</label><input name="nr_kuponi" required></div>
                        <div><label>Lloji</label><select name="lloji"><option>Karburant</option><option>Larje</option><option>Ushqim / Dietë</option><option>Tjetër</option></select></div>
                        <div><label>Shuma</label><input name="shuma" type="number" step="0.01" value="0"></div>
                        <div><label>Litra (nëse ka)</label><input name="litra" type="number" step="0.01" value="0"></div>
                        <div><label>Data *</label><input name="data_kuponit" type="date" required value="<?= date('Y-m-d') ?>"></div>
                        <div><label>Përdoruesi</label><input name="perdoruesi"></div>
                    </div>
                    <button type="submit" class="btn" style="margin-top:12px">+ Ruaj kuponin</button>
                </form>
            </div>
            <div class="card">
                <h2>Kuponat e regjistruar</h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Data</th><th>Nr. Kuponi</th><th>Mjeti</th><th>Lloji</th><th>Shuma</th><th></th></tr></thead>
                    <tbody>
                    <?php foreach ($rows as $r): ?>
                        <tr>
                            <td><?= h(format_data($r['data_kuponit'])) ?></td>
                            <td><strong><?= h($r['nr_kuponi']) ?></strong></td>
                            <td><?= h($r['targa'] ?: '—') ?></td>
                            <td><?= h($r['lloji']) ?></td>
                            <td><?= h(format_leke($r['shuma'])) ?></td>
                            <td>
                                <form method="post" action="dergo.php" style="display:inline">
                                    <input type="hidden" name="_csrf" value="<?= $csrf ?>"><input type="hidden" name="veprimi" value="kupon_fshi"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="kthehu" value="index.php?tab=kupona">
                                    <button class="btn del sm">Fshi</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'kalendari':
        $skadencat = llogarit_skadencat(90, $diteUrgjent);
        ?>
        <div class="card">
            <h2>Kalendari i skadencave (90 ditët e ardhshme + të skaduara)</h2>
            <div class="tbl-wrap"><table>
                <thead><tr><th>Data</th><th>Tipi</th><th>Targa</th><th>Përshkrimi</th><th>Mbetur</th></tr></thead>
                <tbody>
                <?php foreach ($skadencat as $s): ?>
                    <tr>
                        <td><strong><?= h(format_data($s['data'])) ?></strong></td>
                        <td><?= h($s['tipi']) ?></td>
                        <td><?= h($s['targa']) ?> <small style="color:var(--mut)"><?= h($s['mjet']) ?></small></td>
                        <td><?= h($s['emertimi']) ?></td>
                        <td><span class="pill <?= $s['dite'] < 0 || $s['urgjent'] ? 'bad' : 'warn' ?>"><?= $s['dite'] < 0 ? 'Skaduar (' . abs($s['dite']) . ' ditë)' : $s['dite'] . ' ditë' ?></span></td>
                    </tr>
                <?php endforeach; ?>
                <?php if (!$skadencat): ?><tr><td colspan="5">Asnjë skadim në 90 ditët e ardhshme.</td></tr><?php endif; ?>
                </tbody>
            </table></div>
        </div>
        <?php
        break;

    // =========================================================================
    case 'statistika':
        $mujore = $pdo->query("SELECT DATE_FORMAT(data_furnizimit, '%Y-%m') AS muaji, SUM(litra) AS litra, SUM(shuma) AS shuma FROM furnizime GROUP BY muaji ORDER BY muaji DESC LIMIT 12")->fetchAll();
        $maxShuma = 1;
        foreach ($mujore as $row) $maxShuma = max($maxShuma, (float)$row['shuma']);
        ?>
        <div class="card">
            <h2>Shpenzimet mujore të karburantit (12 muajt e fundit)</h2>
            <?php if (!$mujore): ?>
                <p style="color:var(--mut)">Nuk ka ende të dhëna furnizimesh.</p>
            <?php else: ?>
                <div style="display:grid;gap:10px">
                <?php foreach ($mujore as $row): $pct = round(((float)$row['shuma'] / $maxShuma) * 100); ?>
                    <div>
                        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                            <strong><?= h($row['muaji']) ?></strong>
                            <span><?= number_format((float)$row['litra'], 1) ?> L · <strong><?= h(format_leke($row['shuma'])) ?></strong></span>
                        </div>
                        <div style="background:#e2e8f0;height:10px;border-radius:999px;overflow:hidden">
                            <div style="background:var(--p);height:100%;width:<?= $pct ?>%"></div>
                        </div>
                    </div>
                <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
        <?php
        break;

    // =========================================================================
    case 'paneli':
    default:
        $nrMjete = count($mjeteList);
        $nrAktive = count(array_filter($mjeteList, fn($m) => $m['statusi'] === 'aktiv'));
        $muaji = date('Y-m');
        $karbMuaj = (float)$pdo->query("SELECT COALESCE(SUM(shuma),0) FROM furnizime WHERE DATE_FORMAT(data_furnizimit,'%Y-%m') = '{$muaji}'")->fetchColumn();
        $shpenzMuaj = (float)$pdo->query("SELECT COALESCE(SUM(shuma),0) FROM shpenzime WHERE DATE_FORMAT(data_shpenzimit,'%Y-%m') = '{$muaji}'")->fetchColumn();
        $servisMuaj = (float)$pdo->query("SELECT COALESCE(SUM(kosto),0) FROM servise WHERE DATE_FORMAT(data_servisit,'%Y-%m') = '{$muaji}'")->fetchColumn();
        $skadencat = llogarit_skadencat($diteParaprak, $diteUrgjent);
        $fleteAktive = $pdo->query("SELECT f.*, m.targa FROM flete_udhetimi f JOIN mjete m ON m.id=f.mjet_id WHERE f.statusi='ne_udhetim' ORDER BY f.data_nisjes DESC LIMIT 8")->fetchAll();
        ?>
        <div class="kpis">
            <div class="kpi"><div class="lbl">Mjete totale</div><div class="val"><?= $nrMjete ?></div><div class="sub"><?= $nrAktive ?> aktive</div></div>
            <div class="kpi"><div class="lbl">Skadenca të afërta</div><div class="val"><?= count($skadencat) ?></div><div class="sub">brenda <?= $diteParaprak ?> ditësh</div></div>
            <div class="kpi"><div class="lbl">Karburant (ky muaj)</div><div class="val"><?= h(format_leke($karbMuaj)) ?></div><div class="sub"><?= h($muaji) ?></div></div>
            <div class="kpi"><div class="lbl">Servise + Shpenzime</div><div class="val"><?= h(format_leke($servisMuaj + $shpenzMuaj)) ?></div><div class="sub">ky muaj</div></div>
        </div>

        <div class="grid2">
            <div class="card">
                <h2>Alarme & Skadenca <a href="index.php?tab=kalendari" class="btn sec sm">Shiko të gjitha</a></h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Targa</th><th>Tipi</th><th>Përshkrimi</th><th>Mbetur</th></tr></thead>
                    <tbody>
                    <?php foreach (array_slice($skadencat, 0, 8) as $s): ?>
                        <tr>
                            <td><strong><?= h($s['targa']) ?></strong></td>
                            <td><?= h($s['tipi']) ?></td>
                            <td><?= h($s['emertimi']) ?></td>
                            <td><span class="pill <?= $s['dite'] < 0 || $s['urgjent'] ? 'bad' : 'warn' ?>"><?= $s['dite'] < 0 ? 'Skaduar' : $s['dite'] . 'd' ?></span></td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (!$skadencat): ?><tr><td colspan="4" style="color:var(--mut)">Gjithçka në rregull — asnjë skadencë e afërt.</td></tr><?php endif; ?>
                    </tbody>
                </table></div>
            </div>
            <div class="card">
                <h2>Udhëtime aktive <a href="index.php?tab=flete" class="btn sec sm">Fletët e udhëtimit</a></h2>
                <div class="tbl-wrap"><table>
                    <thead><tr><th>Nr.</th><th>Targa</th><th>Shoferi</th><th>Itinerari</th></tr></thead>
                    <tbody>
                    <?php foreach ($fleteAktive as $f): ?>
                        <tr>
                            <td><strong><?= h($f['nr_flete']) ?></strong></td>
                            <td><?= h($f['targa']) ?></td>
                            <td><?= h($f['shoferi']) ?></td>
                            <td><?= h($f['nisja']) ?> → <?= h($f['destinacioni']) ?></td>
                        </tr>
                    <?php endforeach; ?>
                    <?php if (!$fleteAktive): ?><tr><td colspan="4" style="color:var(--mut)">Asnjë udhëtim aktiv aktualisht.</td></tr><?php endif; ?>
                    </tbody>
                </table></div>
            </div>
        </div>
        <?php
        break;
}

app_footer();
