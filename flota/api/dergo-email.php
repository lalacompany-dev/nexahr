<?php
/**
 * api/dergo-email.php — API për dërgim email me SMTP (kërkon sesion admini platforme)
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

require_once dirname(__DIR__) . '/core/bootstrap.php';
plat_sesioni_fillo();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'arsye' => 'Lejohet vetëm POST.']);
    exit;
}

if (!plat_admin_aktual()) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'arsye' => 'I paautorizuar.']);
    exit;
}

$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) $in = $_POST;

$per = trim((string)($in['per'] ?? ''));
$subjekti = trim((string)($in['subjekti'] ?? ''));
$trupi = (string)($in['trupi'] ?? '');

if ($per === '' || $subjekti === '' || $trupi === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'arsye' => 'Fushat per, subjekti dhe trupi janë të detyrueshme.']);
    exit;
}

$res = posta_dergo(plat_smtp_konfig(), $per, $subjekti, $trupi, true);
try {
    plat_db()->prepare('INSERT INTO posta_e_derguar (per_email, subjekti, statusi, gabim) VALUES (?, ?, ?, ?)')
        ->execute([$per, $subjekti, $res['ok'] ? 'derguar' : 'deshtoi', $res['arsye']]);
} catch (Throwable $e) {
}

echo json_encode($res, JSON_UNESCAPED_UNICODE);
