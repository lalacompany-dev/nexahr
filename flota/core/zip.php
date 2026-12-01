<?php
/**
 * core/zip.php — ZIP pa ZipArchive (InfinityFree nuk e ka)
 * Shih PROMPT-I-PLOTE.md §1 kufizimi 1 dhe §7.
 * Strategjia: 1) ZipArchive nëse ekziston, 2) zip CLI nëse ka, 3) ZIP manual (STORE).
 * Asnjë exec() drejtpërdrejt në kodin e biznesit — vetëm këtu, me kontroll.
 */
declare(strict_types=1);

if (!function_exists('zip_krijo')) {
    /**
     * Krijon ZIP nga një listë skedarësh (rrugë absolute) me emra relativë.
     * @param string $dest Rruga e ZIP-it që do të krijohet
     * @param array $files [ ['burim' => '/abs/path', 'emri' => 'app/index.php'], ... ]
     * @return array{ok:bool, arsye:string, metoda:string}
     */
    function zip_krijo(string $dest, array $files): array {
        // 1) ZipArchive nëse disponohet
        if (class_exists('ZipArchive')) {
            $zip = new ZipArchive();
            if ($zip->open($dest, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
                foreach ($files as $f) {
                    if (is_file($f['burim'])) {
                        $zip->addFile($f['burim'], $f['emri']);
                    }
                }
                $zip->close();
                return ['ok' => true, 'arsye' => '', 'metoda' => 'ZipArchive'];
            }
        }
        // 2) zip CLI nëse ka (pa exec të drejtpërdrejtë në biznes — vetëm këtu)
        $zipBin = null;
        foreach (['/usr/bin/zip', '/usr/local/bin/zip', 'zip'] as $cand) {
            if ($cand === 'zip') {
                continue; // mos u mbështet te PATH pa kontroll
            }
            if (is_executable($cand)) {
                $zipBin = $cand;
                break;
            }
        }
        if ($zipBin !== null && function_exists('exec')) {
            // Krijim i sigurt: skedarët e përkohshëm + escapeshellarg
            $tmpdir = sys_get_temp_dir() . '/flota_zip_' . bin2hex(random_bytes(4));
            if (@mkdir($tmpdir, 0755, true)) {
                foreach ($files as $f) {
                    if (!is_file($f['burim'])) continue;
                    $target = $tmpdir . '/' . $f['emri'];
                    @mkdir(dirname($target), 0755, true);
                    @copy($f['burim'], $target);
                }
                $cmd = escapeshellarg($zipBin) . ' -r ' . escapeshellarg($dest) . ' .';
                $out = [];
                $code = 0;
                @exec('cd ' . escapeshellarg($tmpdir) . ' && ' . $cmd . ' 2>&1', $out, $code);
                // Pastrim
                zip_pastro($tmpdir);
                if ($code === 0 && is_file($dest)) {
                    return ['ok' => true, 'arsye' => '', 'metoda' => 'zip CLI'];
                }
            }
        }
        // 3) ZIP manual (STORE, pa kompresim) — funksionon kudo
        $ok = zip_manual($dest, $files);
        return ['ok' => $ok, 'arsye' => $ok ? '' : 'ZIP-i nuk u krijua.', 'metoda' => 'manual'];
    }

    function zip_pastro(string $dir): void {
        if (!is_dir($dir)) return;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $item) {
            $item->isDir() ? @rmdir($item->getPathname()) : @unlink($item->getPathname());
        }
        @rmdir($dir);
    }

    /** Shkruan ZIP manualisht (STORE). CRC32 + përmbajtje lokale + central directory. */
    function zip_manual(string $dest, array $files): bool {
        $dir = dirname($dest);
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $fh = @fopen($dest, 'wb');
        if ($fh === false) return false;
        $central = '';
        $offset = 0;
        $count = 0;
        foreach ($files as $f) {
            if (!is_file($f['burim'])) continue;
            $data = file_get_contents($f['burim']);
            if ($data === false) continue;
            $name = $f['emri'];
            $crc = crc32($data);
            $size = strlen($data);
            $dt = getdate();
            $yr = max(1980, (int)$dt['year']) - 1980;
            $dosdate = ($yr << 9) | ((int)$dt['mon'] << 5) | (int)$dt['mday'];
            $dostime2 = ((int)$dt['hours'] << 11) | ((int)$dt['minutes'] << 5) | ((int)$dt['seconds'] >> 1);
            // Local file header
            $local = pack('VvvvvvVVVvv', 0x04034b50, 20, 0, 0, $dostime2, $dosdate, $crc, $size, $size, strlen($name), 0);
            fwrite($fh, $local . $name . $data);
            // Central directory entry
            $central .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0, 0, $dostime2, $dosdate, $crc, $size, $size, strlen($name), 0, 0, 0, 0, 0, $offset) . $name;
            $offset += strlen($local) + strlen($name) + $size;
            $count++;
        }
        $centralOffset = $offset;
        $end = pack('VvvvvVVv', 0x06054b50, 0, 0, $count, $count, strlen($central), $centralOffset, 0);
        fwrite($fh, $central . $end);
        fclose($fh);
        return is_file($dest) && filesize($dest) > 0;
    }
}
