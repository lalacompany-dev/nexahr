<?php
/**
 * core/posta.php — SMTP (Brevo/Mailgun/Gmail). mail() është i bllokuar (§1 kufizimi 3).
 * Dërgim me socket direkt (pa PHPMailer, pa CDN, pa build step).
 */
declare(strict_types=1);

if (!function_exists('posta_dergo')) {
    /**
     * Dërgon email me SMTP.
     * @param array $cfg: host, port, user, pass, nga_email, nga_emri, enkriptim (ssl|tls|''), timeout
     * @param string $per string[] ose string
     * @return array{ok:bool, arsye:string}
     */
    function posta_dergo(array $cfg, $per, string $subjekti, string $trupi, bool $html = true): array {
        $host = trim((string)($cfg['host'] ?? ''));
        if ($host === '') {
            return ['ok' => false, 'arsye' => 'SMTP host mungon.'];
        }
        $port = (int)($cfg['port'] ?? 587);
        $user = trim((string)($cfg['user'] ?? ''));
        $pass = (string)($cfg['pass'] ?? '');
        $ngaEmail = trim((string)($cfg['nga_email'] ?? $user));
        $ngaEmri = trim((string)($cfg['nga_emri'] ?? 'Sistemi i Flotës'));
        $enk = strtolower(trim((string)($cfg['enkriptim'] ?? 'tls')));
        $timeout = (int)($cfg['timeout'] ?? 15);
        $recipients = is_array($per) ? $per : [$per];
        $recipients = array_values(array_filter(array_map('trim', $recipients)));
        if (empty($recipients)) {
            return ['ok' => false, 'arsye' => 'Mungon marrësi.'];
        }
        if ($ngaEmail === '' || !filter_var($ngaEmail, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'arsye' => 'Emaili i dërguesit është i pavlefshëm.'];
        }
        foreach ($recipients as $r) {
            if (!filter_var($r, FILTER_VALIDATE_EMAIL)) {
                return ['ok' => false, 'arsye' => 'Emaili i marrësit është i pavlefshëm: ' . $r];
            }
        }

        $remote = ($enk === 'ssl' ? 'ssl://' : '') . $host;
        $fp = @fsockopen($remote, $port, $errno, $errstr, $timeout);
        if ($fp === false) {
            return ['ok' => false, 'arsye' => 'Lidhja SMTP dështoi: ' . $errstr];
        }
        stream_set_timeout($fp, $timeout);

        $read = function () use ($fp): string {
            $line = '';
            while (!feof($fp) && ($chunk = fgets($fp, 512)) !== false) {
                $line .= $chunk;
                if (strlen($chunk) < 4 || $chunk[3] === ' ') break;
            }
            return $line;
        };
        $send = function (string $cmd) use ($fp, $read): string {
            fwrite($fp, $cmd . "\r\n");
            return $read();
        };

        $read(); // përshëndetja 220
        $send('EHLO ' . ($cfg['ehlo'] ?? 'localhost'));
        if ($enk === 'tls') {
            $r = $send('STARTTLS');
            if (strpos($r, '220') !== 0) {
                fclose($fp);
                return ['ok' => false, 'arsye' => 'STARTTLS u refuzua.'];
            }
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                fclose($fp);
                return ['ok' => false, 'arsye' => 'TLS dështoi.'];
            }
            $send('EHLO ' . ($cfg['ehlo'] ?? 'localhost'));
        }
        if ($user !== '') {
            $r = $send('AUTH LOGIN');
            if (strpos($r, '334') !== 0) {
                fclose($fp);
                return ['ok' => false, 'arsye' => 'Autentifikimi SMTP u refuzua.'];
            }
            $send(base64_encode($user));
            $r = $send(base64_encode($pass));
            if (strpos($r, '235') !== 0) {
                fclose($fp);
                return ['ok' => false, 'arsye' => 'Kredencialet SMTP janë të gabuara.'];
            }
        }
        $r = $send('MAIL FROM: <' . $ngaEmail . '>');
        if (strpos($r, '250') !== 0) {
            fclose($fp);
            return ['ok' => false, 'arsye' => 'MAIL FROM u refuzua.'];
        }
        foreach ($recipients as $rcpt) {
            $r = $send('RCPT TO: <' . $rcpt . '>');
            if (strpos($r, '250') !== 0 && strpos($r, '251') !== 0) {
                fclose($fp);
                return ['ok' => false, 'arsye' => 'RCPT TO u refuzua për ' . $rcpt . '.'];
            }
        }
        $boundary = '=_flota_' . bin2hex(random_bytes(8));
        $headers = [];
        $headers[] = 'From: ' . posta_kodo($ngaEmri) . ' <' . $ngaEmail . '>';
        $headers[] = 'To: ' . implode(', ', $recipients);
        $headers[] = 'Subject: ' . posta_kodo($subjekti);
        $headers[] = 'MIME-Version: 1.0';
        $headers[] = 'Content-Type: ' . ($html ? 'text/html' : 'text/plain') . '; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: 8bit';
        $headers[] = 'Date: ' . date('r');
        $msg = implode("\r\n", $headers) . "\r\n\r\n" . $trupi . "\r\n.\r\n";
        $r = $send('DATA');
        if (strpos($r, '354') !== 0) {
            fclose($fp);
            return ['ok' => false, 'arsye' => 'DATA u refuzua.'];
        }
        fwrite($fp, $msg);
        $r = $read();
        $send('QUIT');
        fclose($fp);
        if (strpos($r, '250') !== 0) {
            return ['ok' => false, 'arsye' => 'Serveri refuzoi mesazhin.'];
        }
        return ['ok' => true, 'arsye' => ''];
    }

    function posta_kodo(string $s): string {
        // RFC2047 për shqip (karaktere jo-ASCII)
        if (preg_match('/[^\x20-\x7E]/', $s)) {
            return '=?UTF-8?B?' . base64_encode($s) . '?=';
        }
        return str_replace(["\r", "\n"], '', $s);
    }
}
