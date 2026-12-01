<?php
/**
 * app/dergo.php — Veprimet POST/Redirect/GET (§2.1 & §8)
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
$u = kerko_hyrje();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: index.php', true, 302);
    exit;
}

if (!csrf_verifiko()) {
    flash_vendos('err', 'Tokeni i sigurisë (CSRF) është i pavlefshëm. Provoni përsëri.');
    header('Location: ' . ($_SERVER['HTTP_REFERER'] ?? 'index.php'), true, 303);
    exit;
}

$veprimi = trim((string)($_POST['veprimi'] ?? ''));
$kthehu = trim((string)($_POST['kthehu'] ?? 'index.php'));
if (!str_starts_with($kthehu, 'index.php') && !in_array(strtok($kthehu, '?'), ['cilesimet.php', 'perdoruesit.php', 'njoftime.php'], true)) {
    $kthehu = 'index.php';
}

$pdo = db();

// Helper për të përditësuar km_aktuale nëse është më i madh
$perditesoKm = function (int $mjetId, int $km) use ($pdo): void {
    if ($mjetId > 0 && $km > 0) {
        $st = $pdo->prepare('UPDATE mjete SET km_aktuale = GREATEST(km_aktuale, ?) WHERE id = ?');
        $st->execute([$km, $mjetId]);
    }
};

try {
    switch ($veprimi) {
        // ---- MJETE ----
        case 'mjet_shto':
            if (!ka_leje(['pronar', 'menaxher', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $targa = strtoupper(trim((string)($_POST['targa'] ?? '')));
            if ($targa === '') throw new RuntimeException('Targa është e detyrueshme.');
            // Kontrollo limitin e mjeteve nga licenca
            $lic = licence_detaje();
            $maxMjete = (int)($lic['data']['mjete'] ?? 0);
            if ($maxMjete > 0) {
                $cnt = (int)$pdo->query('SELECT COUNT(*) FROM mjete')->fetchColumn();
                if ($cnt >= $maxMjete) throw new RuntimeException("Keni arritur limitin e licencës ({$maxMjete} mjete).");
            }
            $st = $pdo->prepare('INSERT INTO mjete (targa, marka, modeli, viti, karburanti, km_aktuale, perdoruesi, statusi, shasi, ngjyra, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $targa,
                trim((string)($_POST['marka'] ?? '')),
                trim((string)($_POST['modeli'] ?? '')),
                ($_POST['viti'] ?? '') !== '' ? (int)$_POST['viti'] : null,
                trim((string)($_POST['karburanti'] ?? 'Naftë')),
                (int)($_POST['km_aktuale'] ?? 0),
                trim((string)($_POST['perdoruesi'] ?? '')),
                trim((string)($_POST['statusi'] ?? 'aktiv')),
                trim((string)($_POST['shasi'] ?? '')),
                trim((string)($_POST['ngjyra'] ?? '')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('mjet_shto', 'mjete', (int)$pdo->lastInsertId(), 'Targa: ' . $targa);
            flash_vendos('ok', "Mjeti {$targa} u shtua me sukses.");
            break;

        case 'mjet_perditeso':
            if (!ka_leje(['pronar', 'menaxher', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)($_POST['id'] ?? 0);
            $st = $pdo->prepare('UPDATE mjete SET targa=?, marka=?, modeli=?, viti=?, karburanti=?, km_aktuale=?, perdoruesi=?, statusi=?, shenime=? WHERE id=?');
            $st->execute([
                strtoupper(trim((string)($_POST['targa'] ?? ''))),
                trim((string)($_POST['marka'] ?? '')),
                trim((string)($_POST['modeli'] ?? '')),
                ($_POST['viti'] ?? '') !== '' ? (int)$_POST['viti'] : null,
                trim((string)($_POST['karburanti'] ?? 'Naftë')),
                (int)($_POST['km_aktuale'] ?? 0),
                trim((string)($_POST['perdoruesi'] ?? '')),
                trim((string)($_POST['statusi'] ?? 'aktiv')),
                trim((string)($_POST['shenime'] ?? '')),
                $id,
            ]);
            audit_shto('mjet_perditeso', 'mjete', $id, 'Përditësim mjeti');
            flash_vendos('ok', 'Të dhënat e mjetit u përditësuan.');
            break;

        case 'mjet_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Vetëm pronari/menaxheri mund të fshijë mjete.');
            $id = (int)($_POST['id'] ?? 0);
            $pdo->prepare('DELETE FROM mjete WHERE id = ?')->execute([$id]);
            audit_shto('mjet_fshi', 'mjete', $id, 'Fshirje mjeti');
            flash_vendos('ok', 'Mjeti u fshi.');
            break;

        // ---- DOKUMENTE ----
        case 'dokument_shto':
            if (!ka_leje(['pronar', 'menaxher', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $st = $pdo->prepare('INSERT INTO dokumente (mjet_id, lloji, nr_dokumenti, data_leshimit, data_skadimit, institucioni, kosto, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                (int)$_POST['mjet_id'],
                trim((string)$_POST['lloji']),
                trim((string)($_POST['nr_dokumenti'] ?? '')),
                ($_POST['data_leshimit'] ?? '') !== '' ? $_POST['data_leshimit'] : null,
                (string)$_POST['data_skadimit'],
                trim((string)($_POST['institucioni'] ?? '')),
                (float)($_POST['kosto'] ?? 0),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('dokument_shto', 'dokumente', (int)$pdo->lastInsertId(), (string)$_POST['lloji']);
            flash_vendos('ok', 'Dokumenti u regjistrua.');
            break;

        case 'dokument_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM dokumente WHERE id = ?')->execute([$id]);
            audit_shto('dokument_fshi', 'dokumente', $id);
            flash_vendos('ok', 'Dokumenti u fshi.');
            break;

        // ---- TAKSA & KOLAUDIME ----
        case 'taksa_shto':
            if (!ka_leje(['pronar', 'menaxher', 'kontabilist', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $st = $pdo->prepare('INSERT INTO taksa_kolaudime (mjet_id, lloji, data_pageses, data_skadimit, shuma, statusi, shenime) VALUES (?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                (int)$_POST['mjet_id'],
                trim((string)$_POST['lloji']),
                (string)$_POST['data_pageses'],
                (string)$_POST['data_skadimit'],
                (float)($_POST['shuma'] ?? 0),
                trim((string)($_POST['statusi'] ?? 'paguar')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('taksa_shto', 'taksa_kolaudime', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Taksa/Kolaudimi u regjistrua.');
            break;

        case 'taksa_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM taksa_kolaudime WHERE id = ?')->execute([$id]);
            audit_shto('taksa_fshi', 'taksa_kolaudime', $id);
            flash_vendos('ok', 'Regjistrimi u fshi.');
            break;

        // ---- SHPENZIME ----
        case 'shpenzim_shto':
            if (!ka_leje(['pronar', 'menaxher', 'kontabilist', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $mjetId = ($_POST['mjet_id'] ?? '') !== '' ? (int)$_POST['mjet_id'] : null;
            $st = $pdo->prepare('INSERT INTO shpenzime (mjet_id, kategoria, pershkrimi, shuma, data_shpenzimit, furnitori, nr_fature, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $mjetId,
                trim((string)($_POST['kategoria'] ?? 'Tjetër')),
                trim((string)($_POST['pershkrimi'] ?? '')),
                (float)($_POST['shuma'] ?? 0),
                (string)$_POST['data_shpenzimit'],
                trim((string)($_POST['furnitori'] ?? '')),
                trim((string)($_POST['nr_fature'] ?? '')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('shpenzim_shto', 'shpenzime', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Shpenzimi u regjistrua.');
            break;

        case 'shpenzim_fshi':
            if (!ka_leje(['pronar', 'menaxher', 'kontabilist'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM shpenzime WHERE id = ?')->execute([$id]);
            audit_shto('shpenzim_fshi', 'shpenzime', $id);
            flash_vendos('ok', 'Shpenzimi u fshi.');
            break;

        // ---- FURNIZIME KARBURANTI ----
        case 'furnizim_shto':
            if (!ka_leje(['pronar', 'menaxher', 'kontabilist', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $mjetId = (int)$_POST['mjet_id'];
            $litra = (float)($_POST['litra'] ?? 0);
            $cmimi = (float)($_POST['cmimi_liter'] ?? 0);
            $shuma = (float)($_POST['shuma'] ?? 0);
            if ($shuma <= 0 && $litra > 0 && $cmimi > 0) $shuma = round($litra * $cmimi, 2);
            if ($cmimi <= 0 && $litra > 0 && $shuma > 0) $cmimi = round($shuma / $litra, 2);
            $km = (int)($_POST['km_ne_furnizim'] ?? 0);
            $st = $pdo->prepare('INSERT INTO furnizime (mjet_id, data_furnizimit, litra, cmimi_liter, shuma, km_ne_furnizim, karburanti, stacioni, shoferi, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $mjetId,
                (string)$_POST['data_furnizimit'],
                $litra,
                $cmimi,
                $shuma,
                $km,
                trim((string)($_POST['karburanti'] ?? 'Naftë')),
                trim((string)($_POST['stacioni'] ?? '')),
                trim((string)($_POST['shoferi'] ?? '')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            $perditesoKm($mjetId, $km);
            audit_shto('furnizim_shto', 'furnizime', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Furnizimi u regjistrua.');
            break;

        case 'furnizim_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM furnizime WHERE id = ?')->execute([$id]);
            audit_shto('furnizim_fshi', 'furnizime', $id);
            flash_vendos('ok', 'Furnizimi u fshi.');
            break;

        // ---- SERVISE ----
        case 'servis_shto':
            if (!ka_leje(['pronar', 'menaxher', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $mjetId = (int)$_POST['mjet_id'];
            $km = (int)($_POST['km_servisit'] ?? 0);
            $st = $pdo->prepare('INSERT INTO servise (mjet_id, lloji, pershkrimi, data_servisit, km_servisit, kosto, servisi_emri, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $mjetId,
                trim((string)($_POST['lloji'] ?? 'Periodik')),
                trim((string)($_POST['pershkrimi'] ?? '')),
                (string)$_POST['data_servisit'],
                $km,
                (float)($_POST['kosto'] ?? 0),
                trim((string)($_POST['servisi_emri'] ?? '')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            $perditesoKm($mjetId, $km);
            audit_shto('servis_shto', 'servise', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Servisi u regjistrua.');
            break;

        case 'servis_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM servise WHERE id = ?')->execute([$id]);
            audit_shto('servis_fshi', 'servise', $id);
            flash_vendos('ok', 'Servisi u fshi.');
            break;

        // ---- INTERVALE SERVISI ----
        case 'interval_shto':
            if (!ka_leje(['pronar', 'menaxher', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $st = $pdo->prepare('INSERT INTO intervale_servisi (mjet_id, lloji, interval_km, interval_muaj, km_fundit, data_fundit, aktiv, shenime) VALUES (?, ?, ?, ?, ?, ?, 1, ?)');
            $st->execute([
                (int)$_POST['mjet_id'],
                trim((string)$_POST['lloji']),
                (int)($_POST['interval_km'] ?? 10000),
                (int)($_POST['interval_muaj'] ?? 12),
                (int)($_POST['km_fundit'] ?? 0),
                ($_POST['data_fundit'] ?? '') !== '' ? $_POST['data_fundit'] : null,
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('interval_shto', 'intervale_servisi', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Intervali i servisit u shtua.');
            break;

        case 'interval_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM intervale_servisi WHERE id = ?')->execute([$id]);
            audit_shto('interval_fshi', 'intervale_servisi', $id);
            flash_vendos('ok', 'Intervali u fshi.');
            break;

        // ---- FLETË UDHËTIMI ----
        case 'flete_shto':
            if (!ka_leje(['pronar', 'menaxher', 'operator', 'perdorues'])) throw new RuntimeException('Nuk keni leje.');
            $mjetId = (int)$_POST['mjet_id'];
            $nr = trim((string)($_POST['nr_flete'] ?? ''));
            if ($nr === '') $nr = 'FU-' . date('Ymd-His');
            $kmNisje = (int)($_POST['km_nisje'] ?? 0);
            $kmMberr = ($_POST['km_mberritje'] ?? '') !== '' ? (int)$_POST['km_mberritje'] : null;
            $statusi = $kmMberr !== null ? 'perfunduar' : trim((string)($_POST['statusi'] ?? 'ne_udhetim'));
            $st = $pdo->prepare('INSERT INTO flete_udhetimi (mjet_id, nr_flete, shoferi, nisja, destinacioni, data_nisjes, data_mberritjes, km_nisje, km_mberritje, qellimi, statusi, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $mjetId,
                $nr,
                trim((string)($_POST['shoferi'] ?? '')),
                trim((string)($_POST['nisja'] ?? '')),
                trim((string)($_POST['destinacioni'] ?? '')),
                str_replace('T', ' ', (string)($_POST['data_nisjes'] ?? date('Y-m-d H:i'))),
                ($_POST['data_mberritjes'] ?? '') !== '' ? str_replace('T', ' ', (string)$_POST['data_mberritjes']) : null,
                $kmNisje,
                $kmMberr,
                trim((string)($_POST['qellimi'] ?? '')),
                $statusi,
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            $perditesoKm($mjetId, max($kmNisje, (int)($kmMberr ?? 0)));
            audit_shto('flete_shto', 'flete_udhetimi', (int)$pdo->lastInsertId(), $nr);
            flash_vendos('ok', "Fleta e udhëtimit {$nr} u regjistrua.");
            break;

        case 'flete_mbyll':
            if (!ka_leje(['pronar', 'menaxher', 'operator', 'perdorues'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $kmM = (int)($_POST['km_mberritje'] ?? 0);
            $st = $pdo->prepare('UPDATE flete_udhetimi SET data_mberritjes = NOW(), km_mberritje = ?, statusi = ? WHERE id = ?');
            $st->execute([$kmM, 'perfunduar', $id]);
            $row = $pdo->prepare('SELECT mjet_id FROM flete_udhetimi WHERE id = ?');
            $row->execute([$id]);
            if ($r = $row->fetch()) $perditesoKm((int)$r['mjet_id'], $kmM);
            audit_shto('flete_mbyll', 'flete_udhetimi', $id);
            flash_vendos('ok', 'Fleta e udhëtimit u mbyll.');
            break;

        case 'flete_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM flete_udhetimi WHERE id = ?')->execute([$id]);
            audit_shto('flete_fshi', 'flete_udhetimi', $id);
            flash_vendos('ok', 'Fleta u fshi.');
            break;

        // ---- KUPONA ----
        case 'kupon_shto':
            if (!ka_leje(['pronar', 'menaxher', 'kontabilist', 'operator'])) throw new RuntimeException('Nuk keni leje.');
            $mjetId = ($_POST['mjet_id'] ?? '') !== '' ? (int)$_POST['mjet_id'] : null;
            $st = $pdo->prepare('INSERT INTO kupona (mjet_id, nr_kuponi, lloji, shuma, litra, data_kuponit, perdoruesi, statusi, shenime) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $st->execute([
                $mjetId,
                trim((string)$_POST['nr_kuponi']),
                trim((string)($_POST['lloji'] ?? 'Karburant')),
                (float)($_POST['shuma'] ?? 0),
                (float)($_POST['litra'] ?? 0),
                (string)$_POST['data_kuponit'],
                trim((string)($_POST['perdoruesi'] ?? '')),
                trim((string)($_POST['statusi'] ?? 'aktiv')),
                trim((string)($_POST['shenime'] ?? '')),
            ]);
            audit_shto('kupon_shto', 'kupona', (int)$pdo->lastInsertId());
            flash_vendos('ok', 'Kuponi u regjistrua.');
            break;

        case 'kupon_fshi':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            $pdo->prepare('DELETE FROM kupona WHERE id = ?')->execute([$id]);
            audit_shto('kupon_fshi', 'kupona', $id);
            flash_vendos('ok', 'Kuponi u fshi.');
            break;

        // ---- PËRDORUESIT ----
        case 'perdorues_shto':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Vetëm pronari/menaxheri menaxhon përdoruesit.');
            $emri = trim((string)($_POST['emri'] ?? ''));
            $email = trim((string)($_POST['email'] ?? ''));
            $pass = (string)($_POST['fjalekalim'] ?? '');
            $roli = trim((string)($_POST['roli'] ?? 'perdorues'));
            $roleLejuar = ['pronar', 'menaxher', 'kontabilist', 'operator', 'perdorues'];
            if (!in_array($roli, $roleLejuar, true)) $roli = 'perdorues';
            if ($emri === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) {
                throw new RuntimeException('Plotësoni emrin, emailin e vlefshëm dhe fjalëkalimin (min 6 karaktere).');
            }
            $st = $pdo->prepare('INSERT INTO perdorues (emri, email, fjalekalim_hash, roli, aktiv, telefon) VALUES (?, ?, ?, ?, 1, ?)');
            $st->execute([$emri, $email, password_hash($pass, PASSWORD_DEFAULT), $roli, trim((string)($_POST['telefon'] ?? ''))]);
            audit_shto('perdorues_shto', 'perdorues', (int)$pdo->lastInsertId(), $email);
            flash_vendos('ok', "Përdoruesi {$emri} u krijua.");
            break;

        case 'perdorues_status':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $id = (int)$_POST['id'];
            if ($id === (int)$u['id']) throw new RuntimeException('Nuk mund të çaktivizoni veten.');
            $aktiv = (int)($_POST['aktiv'] ?? 1);
            $pdo->prepare('UPDATE perdorues SET aktiv = ? WHERE id = ?')->execute([$aktiv ? 1 : 0, $id]);
            audit_shto('perdorues_status', 'perdorues', $id, 'aktiv=' . $aktiv);
            flash_vendos('ok', 'Statusi i përdoruesit u ndryshua.');
            break;

        // ---- CILËSIMET ----
        case 'cilesime_ruaj':
            if (!ka_leje(['pronar', 'menaxher'])) throw new RuntimeException('Nuk keni leje.');
            $fushat = [
                'firma_emri', 'monedha', 'ngjyra_kryesore', 'ngjyra_theks', 'logo_url',
                'footer_tekst', 'email_njoftimesh', 'telefon', 'adresa', 'dite_paraprak',
                'dite_urgjent', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_nga_email',
                'smtp_nga_emri', 'smtp_enkriptim'
            ];
            foreach ($fushat as $f) {
                if (isset($_POST[$f])) {
                    cilesim_ruaj($f, trim((string)$_POST[$f]));
                }
            }
            if (isset($_POST['smtp_pass']) && (string)$_POST['smtp_pass'] !== '') {
                cilesim_ruaj('smtp_pass', (string)$_POST['smtp_pass']);
            }
            audit_shto('cilesime_ruaj', 'cilesime', null, 'Përditësim cilësimesh');
            flash_vendos('ok', 'Cilësimet u ruajtën me sukses.');
            break;

        default:
            throw new RuntimeException('Veprim i panjohur.');
    }
} catch (Throwable $e) {
    flash_vendos('err', $e->getMessage());
}

header('Location: ' . $kthehu, true, 303);
exit;
