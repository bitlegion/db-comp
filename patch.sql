-- Database Schema Patch Script
-- Generated on: 2025-09-18T20:28:15.996Z
-- Database Type: mysql

-- Drop removed constraints
ALTER TABLE `sessions` DROP CONSTRAINT `PRIMARY`;

-- Drop views (removed and modified)
DROP VIEW IF EXISTS `v_countries`;
DROP VIEW IF EXISTS `v_projects`;

-- Drop removed tables
DROP TABLE IF EXISTS `sessions`;

-- Create new tables
CREATE TABLE `cities` (
  `id` int(10) unsigned NOT NULL,
  `country_iso2_code` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `latitude` decimal(8,2) DEFAULT 'NULL',
  `longitude` decimal(8,2) DEFAULT 'NULL',
  `added_by` int(10) unsigned NOT NULL,
  `updated_by` int(10) unsigned NOT NULL,
  `created_at` timestamp DEFAULT 'NULL',
  `updated_at` timestamp DEFAULT 'NULL',
  `deleted_at` timestamp DEFAULT 'NULL'
);
CREATE TABLE `countries_old` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL DEFAULT '''0''',
  `region` varchar(100) NOT NULL DEFAULT '''0''',
  `code` varchar(3) NOT NULL DEFAULT '''0''',
  PRIMARY KEY (`id`)
);

-- Modify existing tables
ALTER TABLE `organizations` DROP COLUMN `is_enabled`;

-- Create new constraints
-- Unsupported constraint type: PRIMARY KEY

-- Create views (new and modified)
CREATE VIEW `v_countries` AS select `chaos`.`countries`.`id` AS `id`,`chaos`.`countries`.`name` AS `name`,`chaos`.`countries`.`iso2` AS `iso2`,`chaos`.`countries`.`region_id` AS `region_id`,`chaos`.`countries`.`currency` AS `currency`,`chaos`.`countries`.`code` AS `code`,`chaos`.`countries`.`added_by` AS `added_by`,`chaos`.`countries`.`updated_by` AS `updated_by`,`chaos`.`countries`.`is_active` AS `is_active`,`chaos`.`countries`.`is_deleted` AS `is_deleted`,`chaos`.`countries`.`created_at` AS `created_at`,`chaos`.`countries`.`updated_at` AS `updated_at`,`chaos`.`countries`.`area_unit_id` AS `area_unit_id`,`chaos`.`countries`.`latitude` AS `latitude`,`chaos`.`countries`.`longitude` AS `longitude`,`chaos`.`countries`.`code_3` AS `code_3`,`chaos`.`countries`.`numeric_code` AS `numeric_code`,`chaos`.`regions`.`name` AS `region` from (`chaos`.`countries` left join `chaos`.`regions` on(`chaos`.`regions`.`id` = `chaos`.`countries`.`region_id`));
CREATE VIEW `v_projects` AS select `chaos`.`projects`.`id` AS `id`,`chaos`.`projects`.`uuid` AS `uuid`,`chaos`.`projects`.`name` AS `name`,`chaos`.`projects`.`descr` AS `descr`,`chaos`.`projects`.`code` AS `code`,`chaos`.`projects`.`sites` AS `sites`,`chaos`.`projects`.`status` AS `status`,`chaos`.`projects`.`quantum_code` AS `quantum_code`,`chaos`.`projects`.`benef_id` AS `benef_id`,`chaos`.`projects`.`funding_id` AS `funding_id`,`chaos`.`projects`.`step_id` AS `step_id`,`chaos`.`projects`.`status_id` AS `status_id`,`chaos`.`projects`.`app_id` AS `app_id`,`chaos`.`projects`.`categories` AS `categories`,`chaos`.`projects`.`country_id` AS `country_id`,`chaos`.`projects`.`start_date` AS `start_date`,`chaos`.`projects`.`partners` AS `partners`,`chaos`.`projects`.`end_date` AS `end_date`,`chaos`.`projects`.`priority_id` AS `priority_id`,`chaos`.`projects`.`focal_id` AS `focal_id`,`chaos`.`projects`.`budget` AS `budget`,`chaos`.`projects`.`ge_data` AS `ge_data`,`chaos`.`projects`.`sicu_data` AS `sicu_data`,`chaos`.`projects`.`remarks` AS `remarks`,`chaos`.`projects`.`created` AS `created`,`chaos`.`projects`.`updated` AS `updated`,`steps`.`label` AS `step_label`,`steps`.`key` AS `step_key`,`steps`.`value` AS `step_value`,`status`.`label` AS `status_label`,`benef`.`name` AS `benef_name`,`funding`.`name` AS `funding_name`,`apps`.`name` AS `app_name`,`v_countries`.`name` AS `c_name`,`v_countries`.`region` AS `c_region`,`v_countries`.`code` AS `c_code` from ((((((`chaos`.`projects` left join `chaos`.`lookup` `steps` on(`chaos`.`projects`.`step_id` = `steps`.`id`)) left join `chaos`.`organizations` `benef` on(`benef`.`id` = `chaos`.`projects`.`benef_id`)) left join `chaos`.`organizations` `funding` on(`funding`.`id` = `chaos`.`projects`.`funding_id`)) left join `chaos`.`applications` `apps` on(`apps`.`id` = `chaos`.`projects`.`app_id`)) left join `chaos`.`lookup` `status` on(`chaos`.`projects`.`status_id` = `status`.`id`)) left join `chaos`.`v_countries` on(`chaos`.`projects`.`country_id` = `v_countries`.`id`));
