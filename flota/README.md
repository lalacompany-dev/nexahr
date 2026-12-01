# Sistem Menaxhimi Flote (SaaS shumë-klientësh)

Implementim i pavarur në **PHP 8.1+ / MySQL 8 / MariaDB 10.4+**, pa framework, pa build step dhe me ndërfaqe të plotë në gjuhën **shqip**.

## Arkitektura

Dy sisteme të pavarura që lidhen me një **licencë kriptografike RSA-SHA256** (`licence/licenca.key` në formatin `base64(JSON).base64(sig)`):

- **Platforma (`platform/`, `install/`, `api/`, `core/bootstrap.php`, `core/paketa.php`):**
  Regjistron kompanitë, ndjek abonimet, gjeneron kodet 12-karakteresh (`XXXX-XXXX-XXXX`), nënshkruan skedarët `.key` dhe paketon ZIP-in e pastër të klientit (`lala-<slug>.zip`).
- **Klienti (`app/`, `core/standalone.php`, `core/licence.php`, `instalo-shpejt.php`):**
  Punon **standalone** me DB dhe domain të vet. Verifikon licencën **lokalisht** me çelësin publik (`core/licenca-publik.pem`) — nuk varet nga platforma.

## Instalimi i Platformës (një herë)

1. Ngarko skedarët e platformës në server.
2. Krijo një databazë bosh MySQL.
3. Hap `/install/` (`?hapi=instalo`), plotëso të dhënat e DB dhe të administratorit.
4. **Fshij dosjen `/install/`** menjëherë pas instalimit.
5. Hyr te `/platform/hyrje.php`.

## Krijimi dhe Instalimi i Klientit

1. Te `platform/panel.php` krijo kompaninë (`firma`, `domain_kryesor`, `plan`, `data_skadimit`).
2. Te `platform/paketa.php` shkarko **ZIP-in** (`⬇ ZIP`) dhe skedarin e licencës (**🔑 Licenca → ⬇ .key**).
3. Ngarko ZIP-in te hosti i klientit dhe bëj **Extract** në rrënjën e domainit.
4. Hap `/instalo-shpejt.php` dhe plotëso 4 fushat e databazës (te InfinityFree përdor `sqlXXX.infinityfree.com`, **jo** `localhost`) + të dhënat e firmës/adminit.
5. Hap `app/licenca.php` dhe ngarko skedarin `licenca.key` (aktivizimi me skedar punon edhe pas mbrojtjes JS të InfinityFree).

## Kufizimet e hostingut falas & Siguria

- **Hostet falas fshijnë DB-në pas mosaktiviteti të gjatë:** përdorni rregullisht faqen `app/backup.php` (gjeneron SQL pa `DROP TABLE`).
- **Siguria:** `.htaccess` bllokon `core/`, `templates/`, `licence/`, `mjete/`, `*.pem`, `*.key`, `*.sql`, `*.lock`.
- **Çelësi privat (`licence/celes-privat.pem`):** ruhet **vetëm** te platforma dhe është i përjashtuar nga Git (`*.pem`) dhe nga paketat ZIP të klientit.
