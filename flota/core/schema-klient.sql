-- core/schema-klient.sql
-- 12 tabelat e biznesit të klientit (pa fshirje tabelash)
-- Kodimi: utf8mb4_unicode_ci · Motori: InnoDB/MyISAM i pajtueshëm

CREATE TABLE IF NOT EXISTS `mjete` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `targa` VARCHAR(32) NOT NULL,
    `marka` VARCHAR(80) NOT NULL DEFAULT '',
    `modeli` VARCHAR(80) NOT NULL DEFAULT '',
    `viti` SMALLINT NULL DEFAULT NULL,
    `karburanti` VARCHAR(32) NOT NULL DEFAULT 'Naftë',
    `km_aktuale` INT NOT NULL DEFAULT 0,
    `perdoruesi` VARCHAR(120) NOT NULL DEFAULT '',
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'aktiv',
    `shasi` VARCHAR(64) NOT NULL DEFAULT '',
    `ngjyra` VARCHAR(40) NOT NULL DEFAULT '',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_mjete_targa` (`targa`),
    KEY `idx_mjete_statusi` (`statusi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dokumente` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `lloji` VARCHAR(80) NOT NULL,
    `nr_dokumenti` VARCHAR(80) NOT NULL DEFAULT '',
    `data_leshimit` DATE NULL DEFAULT NULL,
    `data_skadimit` DATE NOT NULL,
    `institucioni` VARCHAR(120) NOT NULL DEFAULT '',
    `kosto` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_dok_mjet` (`mjet_id`),
    KEY `idx_dok_skadim` (`data_skadimit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `taksa_kolaudime` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `lloji` VARCHAR(80) NOT NULL,
    `data_pageses` DATE NOT NULL,
    `data_skadimit` DATE NOT NULL,
    `shuma` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'paguar',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_taksa_mjet` (`mjet_id`),
    KEY `idx_taksa_skadim` (`data_skadimit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shpenzime` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NULL DEFAULT NULL,
    `kategoria` VARCHAR(80) NOT NULL DEFAULT 'Tjetër',
    `pershkrimi` VARCHAR(255) NOT NULL DEFAULT '',
    `shuma` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `data_shpenzimit` DATE NOT NULL,
    `furnitori` VARCHAR(120) NOT NULL DEFAULT '',
    `nr_fature` VARCHAR(80) NOT NULL DEFAULT '',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_shp_mjet` (`mjet_id`),
    KEY `idx_shp_data` (`data_shpenzimit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `furnizime` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `data_furnizimit` DATE NOT NULL,
    `litra` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `cmimi_liter` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `shuma` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `km_ne_furnizim` INT NOT NULL DEFAULT 0,
    `karburanti` VARCHAR(32) NOT NULL DEFAULT 'Naftë',
    `stacioni` VARCHAR(120) NOT NULL DEFAULT '',
    `shoferi` VARCHAR(120) NOT NULL DEFAULT '',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_fur_mjet` (`mjet_id`),
    KEY `idx_fur_data` (`data_furnizimit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `servise` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `lloji` VARCHAR(80) NOT NULL DEFAULT 'Periodik',
    `pershkrimi` VARCHAR(255) NOT NULL DEFAULT '',
    `data_servisit` DATE NOT NULL,
    `km_servisit` INT NOT NULL DEFAULT 0,
    `kosto` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `servisi_emri` VARCHAR(120) NOT NULL DEFAULT '',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_srv_mjet` (`mjet_id`),
    KEY `idx_srv_data` (`data_servisit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `intervale_servisi` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `lloji` VARCHAR(80) NOT NULL,
    `interval_km` INT NOT NULL DEFAULT 10000,
    `interval_muaj` INT NOT NULL DEFAULT 12,
    `km_fundit` INT NOT NULL DEFAULT 0,
    `data_fundit` DATE NULL DEFAULT NULL,
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_int_mjet` (`mjet_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `flete_udhetimi` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NOT NULL,
    `nr_flete` VARCHAR(64) NOT NULL,
    `shoferi` VARCHAR(120) NOT NULL DEFAULT '',
    `nisja` VARCHAR(160) NOT NULL DEFAULT '',
    `destinacioni` VARCHAR(160) NOT NULL DEFAULT '',
    `data_nisjes` DATETIME NOT NULL,
    `data_mberritjes` DATETIME NULL DEFAULT NULL,
    `km_nisje` INT NOT NULL DEFAULT 0,
    `km_mberritje` INT NULL DEFAULT NULL,
    `qellimi` VARCHAR(255) NOT NULL DEFAULT '',
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'ne_udhetim',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_fu_mjet` (`mjet_id`),
    KEY `idx_fu_nr` (`nr_flete`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kupona` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `mjet_id` INT NULL DEFAULT NULL,
    `nr_kuponi` VARCHAR(64) NOT NULL,
    `lloji` VARCHAR(64) NOT NULL DEFAULT 'Karburant',
    `shuma` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `litra` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `data_kuponit` DATE NOT NULL,
    `perdoruesi` VARCHAR(120) NOT NULL DEFAULT '',
    `statusi` VARCHAR(32) NOT NULL DEFAULT 'aktiv',
    `shenime` TEXT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_kup_mjet` (`mjet_id`),
    KEY `idx_kup_nr` (`nr_kuponi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cilesime` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `celes` VARCHAR(100) NOT NULL,
    `vlera` TEXT NULL,
    `perditesuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_cilesime_celes` (`celes`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `perdorues` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `emri` VARCHAR(120) NOT NULL,
    `email` VARCHAR(160) NOT NULL,
    `fjalekalim_hash` VARCHAR(255) NOT NULL,
    `roli` VARCHAR(32) NOT NULL DEFAULT 'perdorues',
    `aktiv` TINYINT(1) NOT NULL DEFAULT 1,
    `telefon` VARCHAR(40) NOT NULL DEFAULT '',
    `hyrja_fundit` DATETIME NULL DEFAULT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_perdorues_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_vendor` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `perdorues_id` INT NULL DEFAULT NULL,
    `perdorues_emri` VARCHAR(120) NOT NULL DEFAULT '',
    `veprimi` VARCHAR(80) NOT NULL,
    `tabela` VARCHAR(64) NOT NULL DEFAULT '',
    `rekord_id` INT NULL DEFAULT NULL,
    `detaje` TEXT NULL,
    `ip` VARCHAR(45) NOT NULL DEFAULT '',
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_aud_koha` (`krijuar_me`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
