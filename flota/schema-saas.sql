-- schema-saas.sql
-- Arkivore — skemë e vjetër multi-tenant me një DB (NUK përdoret në prodhim).
-- Arkitektura aktuale përdor DB të ndara: platform/schema-platform.sql + core/schema-klient.sql.
-- Pa fshirje tabelash.

CREATE TABLE IF NOT EXISTS `saas_tenants_archive` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(80) NOT NULL,
    `firma` VARCHAR(160) NOT NULL,
    `krijuar_me` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_arch_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
