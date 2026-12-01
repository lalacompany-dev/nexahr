<?php
/**
 * api/aktivizo.php — API: POST {kodi, domain} → licencë JSON (§3.5)
 * Shënim: Te InfinityFree, rruga me skedar (app/licenca.php) është kryesore.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

require_once dirname(__DIR__) . '/core/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'arsye' => 'Lejohet vetëm POST.']);
    exit;
}

if (!plat_konfiguruar()) {
    http_response_code(503);
    echo json_encode(['ok' => false, 'arsye' => 'Platforma nuk është konfiguruar.']);
    exit;
}

$raw = file_get_contents('php://input');
$in = json_decode((string)$raw, true);
if (!is_array($in)) {
    $in = $_POST;
}

$kodi = trim((string)($in['kodi'] ?? ''));
$domain = strtolower(trim((string)($in['domain'] ?? '')));
$domain = preg_replace('/:\d+$/', '', $domain) ?? $domain;
$domain = preg_replace('/^www\./', '', $domain) ?? $domain;

if ($kodi === '' || $domain === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'arsye' => 'Mungon kodi ose domaini.']);
    exit;
}

try {
    $pdo = plat_db();
    $ver = aktivizim_verifiko($pdo, $kodi);
    if (!$ver['ok']) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'arsye' => $ver['arsye']]);
        exit;
    }
    $row = $ver['rresht'];

    // Kontrollo kompaninë dhe statusin (§4.2: jo-aktiv → 403)
    $stC = $pdo->prepare('SELECT * FROM companies WHERE id = ? LIMIT 1');
    $stC->execute([(int)$row['company_id']]);
    $comp = $stC->fetch();
    if (!$comp || !in_array($comp['statusi'], ['aktiv', 'provë'], true)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'arsye' => 'Kompania nuk është aktive (statusi: ' . ($comp['statusi'] ?? 'panjohur') . ').']);
        exit;
    }

    // Verifiko që domaini përputhet me atë të regjistruar (nëse është vendosur)
    $compDom = preg_replace('/^www\./', '', strtolower(trim((string)$comp['domain_kryesor']))) ?? '';
    if ($compDom !== '' && $compDom !== $domain) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'arsye' => 'Kodi është i lidhur me domainin ' . $compDom . '.']);
        exit;
    }

    $lic = licence_krijo([
        'firma' => $comp['firma'],
        'domain' => $domain,
        'plan' => $comp['plan'],
        'krijuar' => date('Y-m-d'),
        'skadon' => $comp['data_skadimit'],
        'mjete' => (int)$row['mjete'],
    ]);
    if ($lic === '') {
        http_response_code(500);
        echo json_encode(['ok' => false, 'arsye' => 'Nënshkrimi i licencës dështoi (çelësi privat mungon).']);
        exit;
    }

    aktivizim_konsumo($pdo, $kodi, $domain);
    plat_audit('api_aktivizim', (int)$comp['id'], 'Aktivizuar via API për ' . $domain);

    echo json_encode(['ok' => true, 'licenca' => $lic], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'arsye' => 'Gabim i brendshëm i serverit.']);
}
