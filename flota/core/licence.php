<?php
/**
 * core/licence.php — Krijim / verifikim licence + kode aktivizimi
 * Sistem Menaxhimi Flote (SaaS) — Shih PROMPT-I-PLOTE.md §3
 *
 * Formati: licenca.key = base64(JSON) . "." . base64(RSA-SHA256(nënshkrim i JSON))
 * Verifikimi bëhet LOKALISHT te klienti, pa telefonuar platformën.
 * PHP 8.1+, pa framework, pa exec(), pa ZipArchive.
 */
declare(strict_types=1);

if (!function_exists('licence_rruga')) {
    /** Rruga e skedarit të licencës te klienti: licence/licenca.key */
    function licence_rruga(): string {
        // Kërkohet lart nga core/ (rrënja e projektit)
        $candidate = dirname(__DIR__) . '/licence/licenca.key';
        if (is_dir(dirname(__DIR__) . '/licence')) {
            return $candidate;
        }
        // Nëse core/ është në rrënjë (instalim i sheshtë), provojmë ../licence dhe ./licence
        if (is_file(dirname(__DIR__) . '/licence/licenca.key')) {
            return dirname(__DIR__) . '/licence/licenca.key';
        }
        return $candidate;
    }

    /** Çelësi publik — renditja e kërkimit sipas §3.3 */
    function celes_publik(): ?string {
        $paths = [
            __DIR__ . '/licenca-publik.pem',
            dirname(__DIR__) . '/app/licenca-publik.pem',
            dirname(__DIR__) . '/licence/celes-publik.pem',
            __DIR__ . '/../licence/celes-publik.pem',
        ];
        foreach ($paths as $p) {
            if (is_file($p)) {
                $c = file_get_contents($p);
                if ($c !== false && str_contains($c, 'BEGIN PUBLIC KEY')) {
                    return $c;
                }
            }
        }
        // Çelës i ngulitur (fallback) — DUHET të përputhet me celes-privat.pem të platformës
        return "-----BEGIN PUBLIC KEY-----\n"
            . "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqeEdwBRYI7mecQE36iPN\n"
            . "y7tnDyWHsym28XHRUR5BAP7gH/a1retcp3zaG7Jdr8C7Gsm45bJxgVusXJAAD3U4\n"
            . "GxTV583g/02sM2nW+5C4W0dlSKeu6qLpZ/kNgu+qVkoK8eUXfpEvnjD+6oJSA1lQ\n"
            . "LMb1/Y12fTS8wOGD4T8rK1nfFxKViQYxogVl9Fux/pAHKRvMnAfWgnho6uAgiloo\n"
            . "Wmp8MpTMWgLsCybg7RpbQLD5Ds4bSQMKShOhaFUbsVzc04baHkpHJEHyzvhQyAvj\n"
            . "2KbKj9Sul5ABwqjF7kmG3+bbnE7Rp9Ks52C+P327paB0DiViKrRL4G/cf5/sEnjD\n"
            . "SQIDAQAB\n"
            . "-----END PUBLIC KEY-----\n";
    }

    /** Çelësi privat — VETËM te platforma. NUK shkon kurrë te klienti. */
    function celes_privat(): ?string {
        $paths = [
            dirname(__DIR__) . '/licence/celes-privat.pem',
            __DIR__ . '/../licence/celes-privat.pem',
            __DIR__ . '/celes-privat.pem',
        ];
        foreach ($paths as $p) {
            if (is_file($p)) {
                $c = file_get_contents($p);
                if ($c !== false && str_contains($c, 'PRIVATE KEY')) {
                    return $c;
                }
            }
        }
        return null;
    }

    /**
     * Gjeneron çiftin RSA 2048-bit te platforma nëse licence/celes-privat.pem mungon.
     * Përdoret gjatë install/index.php (pasi *.pem nuk ruhen në Git).
     * @return array{ok:bool, arsye:string}
     */
    function celes_gjenero_nese_mungon(?string $root = null): array {
        if (celes_privat() !== null) {
            return ['ok' => true, 'arsye' => 'Çelësi privat ekziston tashmë.'];
        }
        $root = $root ?: dirname(__DIR__);
        if (!function_exists('openssl_pkey_new')) {
            return ['ok' => false, 'arsye' => 'Zgjerimi PHP OpenSSL mungon.'];
        }
        $res = @openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        if ($res === false) {
            // Fallback për hostet pa openssl.cnf të konfiguruar
            $tmpCnf = tempnam(sys_get_temp_dir(), 'ossl_');
            if ($tmpCnf !== false) {
                @file_put_contents($tmpCnf, "[req]\ndistinguished_name=dn\n[dn]\n");
                $res = @openssl_pkey_new([
                    'config' => $tmpCnf,
                    'private_key_bits' => 2048,
                    'private_key_type' => OPENSSL_KEYTYPE_RSA,
                ]);
                @unlink($tmpCnf);
            }
        }
        if ($res === false) {
            return ['ok' => false, 'arsye' => 'openssl_pkey_new() dështoi në këtë server.'];
        }
        $privPem = '';
        if (!@openssl_pkey_export($res, $privPem) || $privPem === '') {
            return ['ok' => false, 'arsye' => 'Eksportimi i çelësit privat dështoi.'];
        }
        $det = @openssl_pkey_get_details($res);
        $pubPem = is_array($det) ? (string)($det['key'] ?? '') : '';
        if ($pubPem === '') {
            return ['ok' => false, 'arsye' => 'Nxjerrja e çelësit publik dështoi.'];
        }
        @mkdir($root . '/licence', 0755, true);
        @mkdir($root . '/core', 0755, true);
        @mkdir($root . '/app', 0755, true);
        if (file_put_contents($root . '/licence/celes-privat.pem', $privPem) === false) {
            return ['ok' => false, 'arsye' => 'Nuk mund të shkruhet licence/celes-privat.pem.'];
        }
        @chmod($root . '/licence/celes-privat.pem', 0600);
        @file_put_contents($root . '/licence/celes-publik.pem', $pubPem);
        @file_put_contents($root . '/core/licenca-publik.pem', $pubPem);
        @file_put_contents($root . '/app/licenca-publik.pem', $pubPem);
        return ['ok' => true, 'arsye' => 'Çift çelësash RSA 2048 u gjenerua me sukses.'];
    }

    /**
     * Krijon licencë të nënshkruar.
     * @param array $data: firma, domain, plan, krijuar, skaduar, mjete
     * @return string përmbajtja e licenca.key (ose '' nëse mungon çelësi privat)
     */
    function licence_krijo(array $data): string {
        $priv = celes_privat();
        if ($priv === null) {
            return '';
        }
        $today = date('Y-m-d');
        $payload = [
            'firma'  => (string)($data['firma'] ?? ''),
            'domain' => strtolower(trim((string)($data['domain'] ?? ''))),
            'plan'   => (string)($data['plan'] ?? 'basic'),
            'krijuar' => (string)($data['krijuar'] ?? $today),
            'skadon' => (string)($data['skadon'] ?? date('Y-m-d', strtotime('+1 year'))),
            'mjete'  => (int)($data['mjete'] ?? 0),
        ];
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            return '';
        }
        $sig = '';
        if (!openssl_sign($json, $sig, $priv, OPENSSL_ALGO_SHA256)) {
            return '';
        }
        return base64_encode($json) . '.' . base64_encode($sig);
    }

    /**
     * Verifikon një licencë (string) me çelësin publik.
     * @return array{ok:bool, arsye:string, data:array|null}
     */
    function licence_verifiko(string $licence): array {
        $licence = trim($licence);
        if ($licence === '') {
            return ['ok' => false, 'arsye' => 'Licenca është bosh.', 'data' => null];
        }
        // Saktësisht NJË pikë ndan dy pjesët (§3.2)
        if (substr_count($licence, '.') !== 1) {
            return ['ok' => false, 'arsye' => 'Formati i licencës është i pavlefshëm.', 'data' => null];
        }
        [$b64json, $b64sig] = explode('.', $licence, 2);
        $json = base64_decode($b64json, true);
        $sig  = base64_decode($b64sig, true);
        if ($json === false || $sig === false) {
            return ['ok' => false, 'arsye' => 'Licenca është e dëmtuar (base64).', 'data' => null];
        }
        $pub = celes_publik();
        if ($pub === null) {
            return ['ok' => false, 'arsye' => 'Çelësi publik nuk u gjet.', 'data' => null];
        }
        $v = openssl_verify($json, $sig, $pub, OPENSSL_ALGO_SHA256);
        if ($v !== 1) {
            return ['ok' => false, 'arsye' => 'Nënshkrimi i licencës është i pavlefshëm.', 'data' => null];
        }
        $data = json_decode($json, true);
        if (!is_array($data)) {
            return ['ok' => false, 'arsye' => 'Përmbajtja e licencës është e pavlefshme.', 'data' => null];
        }
        $today = date('Y-m-d');
        $skadon = (string)($data['skadon'] ?? '');
        if ($skadon === '' || $skadon < $today) {
            return ['ok' => false, 'arsye' => 'Licenca ka skaduar më ' . ($skadon ?: '—') . '.', 'data' => $data];
        }
        // Domain — me ose pa www (§3.3 hap 5)
        $host = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? '')));
        $host = preg_replace('/:\d+$/', '', $host) ?? $host;
        $host = preg_replace('/^www\./', '', $host) ?? $host;
        $dom  = strtolower(trim((string)($data['domain'] ?? '')));
        $dom  = preg_replace('/^www\./', '', $dom) ?? $dom;
        if ($host !== '' && $dom !== '' && $host !== $dom) {
            // Në CLI / test pa host, mos blloko — por në web blloko
            if (PHP_SAPI !== 'cli') {
                return ['ok' => false, 'arsye' => 'Licenca është për ' . $dom . ', jo për ' . $host . '.', 'data' => $data];
            }
        }
        return ['ok' => true, 'arsye' => '', 'data' => $data];
    }

    /**
     * Kontrollon licencën e instaluar te klienti (licence/licenca.key).
     * @return array{ok:bool, arsye:string, data:array|null, ekziston:bool}
     */
    function licence_kontrollo(): array {
        $file = licence_rruga();
        if (!is_file($file)) {
            return ['ok' => false, 'arsye' => 'Skedari i licencës nuk u gjet.', 'data' => null, 'ekziston' => false];
        }
        $content = file_get_contents($file);
        if ($content === false || trim($content) === '') {
            return ['ok' => false, 'arsye' => 'Skedari i licencës është bosh.', 'data' => null, 'ekziston' => true];
        }
        $r = licence_verifiko($content);
        $r['ekziston'] = true;
        return $r;
    }

    /** Ruaj licencën e ngarkuar (me skedar) te licence/licenca.key */
    function licence_ruaj(string $licence): bool {
        $file = licence_rruga();
        $dir = dirname($file);
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        return file_put_contents($file, trim($licence) . "\n") !== false;
    }

    // ---------- Kode aktivizimi (§3.4) ----------

    /** Alfabet pa I, O, 0, 1 */
    function aktivizim_alfabet(): string {
        return 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    }

    /** Gjeneron kod 12-karakteresh XXXX-XXXX-XXXX (ruhet pa vija) */
    function aktivizim_gjenero(): string {
        $alpha = aktivizim_alfabet();
        $len = strlen($alpha);
        $code = '';
        for ($i = 0; $i < 12; $i++) {
            $code .= $alpha[random_int(0, $len - 1)];
        }
        return $code;
    }

    function aktivizim_formato(string $kodi): string {
        $k = strtoupper(preg_replace('/[^A-Z0-9]/', '', $kodi) ?? '');
        if (strlen($k) !== 12) {
            return $kodi;
        }
        return substr($k, 0, 4) . '-' . substr($k, 4, 4) . '-' . substr($k, 8, 4);
    }

    function aktivizim_normalizo(string $kodi): string {
        return strtoupper(preg_replace('/[^A-Z0-9]/', '', trim($kodi)) ?? '');
    }

    /**
     * Krijon kod aktivizimi. Ripërdor kodin «i lirë» për të njëjtin domain
     * (klienti që riinstalon nuk humbet kodin) — §3.4 përjashtim.
     * Kërkon PDO (platforma). Kthen kodin pa vija ose '' nëse dështon.
     */
    function aktivizim_krijo(PDO $pdo, int $companyId, string $domain, int $dite, int $mjete): string {
        $domain = strtolower(trim($domain));
        // Ripërdor kodin e lirë për të njëjtin domain
        $st = $pdo->prepare('SELECT kodi FROM licenca_aktivizim WHERE domain = ? AND perdorur_me IS NULL ORDER BY krijuar_me DESC LIMIT 1');
        $st->execute([$domain]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if ($row && !empty($row['kodi'])) {
            $st2 = $pdo->prepare('UPDATE licenca_aktivizim SET company_id = ?, dite = ?, mjete = ? WHERE kodi = ?');
            $st2->execute([$companyId, $dite, $mjete, $row['kodi']]);
            return (string)$row['kodi'];
        }
        for ($try = 0; $try < 10; $try++) {
            $kodi = aktivizim_gjenero();
            try {
                $ins = $pdo->prepare('INSERT INTO licenca_aktivizim (kodi, company_id, dite, mjete, domain, krijuar_me) VALUES (?, ?, ?, ?, ?, NOW())');
                $ins->execute([$kodi, $companyId, $dite, $mjete, $domain]);
                return $kodi;
            } catch (PDOException $e) {
                continue; // kolizë — provo sërish
            }
        }
        return '';
    }

    /** Verifikon kodin pa e konsumuar. @return array{ok:bool, arsye:string, rresht:array|null} */
    function aktivizim_verifiko(PDO $pdo, string $kodi): array {
        $k = aktivizim_normalizo($kodi);
        if (strlen($k) !== 12) {
            return ['ok' => false, 'arsye' => 'Kodi duhet të ketë 12 karaktere (XXXX-XXXX-XXXX).', 'rresht' => null];
        }
        $st = $pdo->prepare('SELECT * FROM licenca_aktivizim WHERE kodi = ? LIMIT 1');
        $st->execute([$k]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return ['ok' => false, 'arsye' => 'Kodi nuk u gjet.', 'rresht' => null];
        }
        if (!empty($row['perdorur_me'])) {
            return ['ok' => false, 'arsye' => 'Kodi është përdorur tashmë.', 'rresht' => $row];
        }
        return ['ok' => true, 'arsye' => '', 'rresht' => $row];
    }

    /** Konsumohet njëherë — mbush perdorur_me (§3.4) */
    function aktivizim_konsumo(PDO $pdo, string $kodi, string $domain): bool {
        $k = aktivizim_normalizo($kodi);
        $st = $pdo->prepare('UPDATE licenca_aktivizim SET perdorur_me = ?, domain = ? WHERE kodi = ? AND perdorur_me IS NULL');
        $st->execute([date('Y-m-d H:i:s'), strtolower(trim($domain)), $k]);
        return $st->rowCount() > 0;
    }
}
