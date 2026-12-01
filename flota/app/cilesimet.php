<?php
/**
 * app/cilesimet.php — Cilësimet e firmës, pamja, SMTP, statusi i licencës
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/_layout.php';

$u = kerko_hyrje();
if (!ka_leje(['pronar', 'menaxher'])) {
    flash_vendos('err', 'Vetëm pronari ose menaxheri ka qasje te cilësimet.');
    header('Location: index.php', true, 302);
    exit;
}

$lic = licence_detaje();
app_header('Cilësimet e sistemit', 'cilesimet');
$csrf = h(csrf_token());
?>
<div class="grid2">
    <div class="card">
        <h2>Të dhënat e firmës & Pamja</h2>
        <form method="post" action="dergo.php">
            <input type="hidden" name="_csrf" value="<?= $csrf ?>">
            <input type="hidden" name="veprimi" value="cilesime_ruaj">
            <input type="hidden" name="kthehu" value="cilesimet.php">

            <label>Emri i firmës</label>
            <input name="firma_emri" value="<?= h(cilesim_merr('firma_emri', firma_emri())) ?>" required>

            <div class="grid2">
                <div>
                    <label>Monedha</label>
                    <select name="monedha">
                        <?php foreach (['ALL', 'EUR', 'USD'] as $m): ?>
                            <option value="<?= $m ?>" <?= cilesim_merr('monedha', 'ALL') === $m ? 'selected' : '' ?>><?= $m ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div>
                    <label>Email njoftimesh</label>
                    <input name="email_njoftimesh" type="email" value="<?= h(cilesim_merr('email_njoftimesh')) ?>">
                </div>
                <div>
                    <label>Ngjyra kryesore</label>
                    <input name="ngjyra_kryesore" type="color" value="<?= h(firma_ngjyra()) ?>" style="height:40px">
                </div>
                <div>
                    <label>Ngjyra theksuese</label>
                    <input name="ngjyra_theks" type="color" value="<?= h(firma_theks()) ?>" style="height:40px">
                </div>
                <div>
                    <label>Paralajmërim skadence (ditë)</label>
                    <input name="dite_paraprak" type="number" value="<?= h(cilesim_merr('dite_paraprak', '30')) ?>">
                </div>
                <div>
                    <label>Urgjent (ditë)</label>
                    <input name="dite_urgjent" type="number" value="<?= h(cilesim_merr('dite_urgjent', '7')) ?>">
                </div>
            </div>

            <label>URL e logos (opsionale)</label>
            <input name="logo_url" value="<?= h(cilesim_merr('logo_url')) ?>" placeholder="https://...">

            <label>Teksti i fundfaqes (footer)</label>
            <input name="footer_tekst" value="<?= h(cilesim_merr('footer_tekst', 'Sistemi i Menaxhimit të Flotës')) ?>">

            <h2 style="margin-top:22px">Konfigurimi SMTP (Brevo / Mailgun / Gmail)</h2>
            <div class="grid2">
                <div><label>SMTP Host</label><input name="smtp_host" value="<?= h(cilesim_merr('smtp_host')) ?>" placeholder="smtp-relay.brevo.com"></div>
                <div><label>SMTP Port</label><input name="smtp_port" type="number" value="<?= h(cilesim_merr('smtp_port', '587')) ?>"></div>
                <div><label>SMTP User</label><input name="smtp_user" value="<?= h(cilesim_merr('smtp_user')) ?>"></div>
                <div><label>SMTP Fjalëkalimi (lëre bosh për të mos e ndryshuar)</label><input name="smtp_pass" type="password"></div>
                <div><label>Email dërguesi (Nga)</label><input name="smtp_nga_email" type="email" value="<?= h(cilesim_merr('smtp_nga_email')) ?>"></div>
                <div>
                    <label>Enkriptimi</label>
                    <select name="smtp_enkriptim">
                        <?php foreach (['tls' => 'TLS (STARTTLS - 587)', 'ssl' => 'SSL (465)', '' => 'Pa enkriptim'] as $k => $lbl): ?>
                            <option value="<?= $k ?>" <?= cilesim_merr('smtp_enkriptim', 'tls') === $k ? 'selected' : '' ?>><?= h($lbl) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>
            <button type="submit" class="btn" style="margin-top:16px">Ruaj cilësimet</button>
        </form>
    </div>

    <div class="card">
        <h2>Detajet e Licencës (RSA-SHA256)</h2>
        <table>
            <tr><th>Firma</th><td><?= h((string)($lic['data']['firma'] ?? '—')) ?></td></tr>
            <tr><th>Domaini i licencuar</th><td><code><?= h((string)($lic['data']['domain'] ?? '—')) ?></code></td></tr>
            <tr><th>Plani</th><td><span class="pill"><?= h((string)($lic['data']['plan'] ?? '—')) ?></span></td></tr>
            <tr><th>Limiti i mjeteve</th><td><?= (int)($lic['data']['mjete'] ?? 0) ?: 'Pa limit' ?></td></tr>
            <tr><th>Krijuar më</th><td><?= h(format_data($lic['data']['krijuar'] ?? '')) ?></td></tr>
            <tr><th>Skadon më</th><td><strong><?= h(format_data($lic['data']['skadon'] ?? '')) ?></strong></td></tr>
        </table>
        <p style="color:var(--mut);font-size:13px;margin-top:14px">
            Verifikimi kryhet lokalisht nga skedari <code>licence/licenca.key</code> pa varësi nga platforma.
        </p>
    </div>
</div>
<?php
app_footer();
