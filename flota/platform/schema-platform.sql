-- platform/schema-platform.sql
-- 10 tabelat e platformës (pa fshirje tabelash)
-- Kodimi: utf8mb4_unicode_ci

CREATE TABLE IF NOT EXISTS `companies` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(80) NOT NULL,
    `firma` VARCHAR(160) NOT NULL,
    `domain_kryesor` VARCHAR(190) NOT NULL,
    `subdomain` VARCHAR(120) NOT NULL DEFAULT '',
    `db_emri` VARCHAR(120) NOT NULL DEFAULT '',
    `plan` VARCHAR(40) NOT NULL DEFAULT 'basic',
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'aktiv',
    `data_fillimit` DATE NULL DEFAULT NULL,
    `data_skadimit` DATE NOT NULL,
    `cmimi_mujor` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `logo_url` VARCHAR(255) NOT NULL DEFAULT '',
    `ngjyra_kryesore` VARCHAR(16) NOT NULL DEFAULT '#1e40af',
    `ngjyra_theks` VARCHAR(16) NOT NULL DEFAULT '#0ea5e9',
    `email_njoftimesh` VARCHAR(160) NOT NULL DEFAULT '',
    `telefon` VARCHAR(40) NOT NULL DEFAULT '',
    `whatsapp` VARCHAR(40) NOT NULL DEFAULT '',
    `adresa` VARCHAR(255) NOT NULL DEFAULT '',
    `footer_tekst` VARCHAR(255) NOT NULL DEFAULT '',
    `gjuha` VARCHAR(10) NOT NULL DEFAULT 'sq',
    `apps_script_url` VARCHAR(255) NOT NULL DEFAULT '',
    `apps_script_key` VARCHAR(160) NOT NULL DEFAULT '',
    `textbee_device` VARCHAR(120) NOT NULL DEFAULT '',
    `textbee_token` VARCHAR(160) NOT NULL DEFAULT '',
    `dite_paraprak` INT NOT NULL DEFAULT 30,
    `dite_urgjent` INT NOT NULL DEFAULT 7,
    `kalendar_aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `perditesuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_companies_slug` (`slug`),
    KEY `idx_companies_domain` (`domain_kryesor`),
    KEY `idx_companies_status` (`statusi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `emri` VARCHAR(120) NOT NULL,
    `email` VARCHAR(160) NOT NULL,
    `fjalekalim_hash` VARCHAR(255) NOT NULL,
    `roli` VARCHAR(32) NOT NULL DEFAULT 'admin',
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `hyrja_fundit` DATETIME NULL DEFAULT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_log` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NULL DEFAULT NULL,
    `user_email` VARCHAR(160) NOT NULL DEFAULT '',
    `veprimi` VARCHAR(100) NOT NULL,
    `company_id` INT NULL DEFAULT NULL,
    `detaje` TEXT NULL,
    `ip` VARCHAR(45) NOT NULL DEFAULT '',
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_audit_koha` (`krijuar_me`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `plans` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `kodi` VARCHAR(40) NOT NULL,
    `emri` VARCHAR(80) NOT NULL,
    `cmimi_mujor` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `max_mjete` INT NOT NULL DEFAULT 25,
    `max_perdorues` INT NOT NULL DEFAULT 5,
    `pershkrimi` VARCHAR(255) NOT NULL DEFAULT '',
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_plans_kodi` (`kodi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `plans` (`kodi`, `emri`, `cmimi_mujor`, `max_mjete`, `max_perdorues`, `pershkrimi`, `aktiv`) VALUES
('basic', 'Bazë', 29.00, 15, 3, 'Deri në 15 mjete dhe 3 përdorues', 1),
('pro', 'Profesional', 59.00, 75, 15, 'Deri në 75 mjete, kujtesa SMTP dhe eksport i plotë', 1),
('enterprise', 'Enterprise', 129.00, 500, 100, 'Deri në 500 mjete dhe mbështetje e dedikuar', 1);

CREATE TABLE IF NOT EXISTS `abonime` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `company_id` INT NOT NULL,
    `plan` VARCHAR(40) NOT NULL DEFAULT 'basic',
    `shuma` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `data_pageses` DATE NOT NULL,
    `muaj` INT NOT NULL DEFAULT 1,
    `data_skadimit_re` DATE NOT NULL,
    `metoda` VARCHAR(60) NOT NULL DEFAULT 'Bankë',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_abonime_comp` (`company_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cilesime_platforme` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `celes` VARCHAR(100) NOT NULL,
    `vlera` TEXT NULL,
    `perditesuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_cp_celes` (`celes`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `posta_e_derguar` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `per_email` VARCHAR(160) NOT NULL,
    `subjekti` VARCHAR(255) NOT NULL,
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'derguar',
    `gabim` TEXT NULL,
    `company_id` INT NULL DEFAULT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_posta_koha` (`krijuar_me`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hyrje_magjike` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `token` VARCHAR(128) NOT NULL,
    `company_id` INT NOT NULL,
    `krijuar_nga` INT NULL DEFAULT NULL,
    `skadon_me` DATETIME NOT NULL,
    `perdorur_me` DATETIME NULL DEFAULT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_hm_token` (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sesione_platforme` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `sesioni_id` VARCHAR(128) NOT NULL,
    `user_id` INT NOT NULL,
    `ip` VARCHAR(45) NOT NULL DEFAULT '',
    `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
    `aktiviteti_fundit` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_sp_sid` (`sesioni_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `licenca_aktivizim` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `kodi` VARCHAR(32) NOT NULL,
    `company_id` INT NOT NULL,
    `dite` INT NOT NULL DEFAULT 365,
    `mjete` INT NOT NULL DEFAULT 50,
    `domain` VARCHAR(190) NOT NULL DEFAULT '',
    `perdorur_me` DATETIME NULL DEFAULT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_la_kodi` (`kodi`),
    KEY `idx_la_domain` (`domain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
