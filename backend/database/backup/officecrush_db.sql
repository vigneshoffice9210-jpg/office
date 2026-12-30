-- OfficeCrush demo database. Personal fields are encrypted: reading them needs the ENCRYPTION_KEYS and BLIND_INDEX_KEY from the backend/.env it was made with.
-- Staff accounts, logins, email codes and the audit log are left empty on purpose.
-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: officecrush_db
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `blocks`
--

DROP TABLE IF EXISTS `blocks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `blocks` (
  `blocker_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `blocked_user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`blocker_id`,`blocked_user_id`),
  KEY `ix_blocked` (`blocked_user_id`),
  CONSTRAINT `fk_blocked` FOREIGN KEY (`blocked_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_blocker` FOREIGN KEY (`blocker_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `blocks`
--

LOCK TABLES `blocks` WRITE;
/*!40000 ALTER TABLE `blocks` DISABLE KEYS */;
/*!40000 ALTER TABLE `blocks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `calls`
--

DROP TABLE IF EXISTS `calls`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `calls` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `conversation_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `caller_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `kind` enum('audio','video') NOT NULL,
  `status` enum('ringing','active','completed','missed','declined','cancelled') NOT NULL DEFAULT 'ringing',
  `started_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `answered_at` datetime(3) DEFAULT NULL,
  `ended_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_call_conversation` (`conversation_id`,`started_at`),
  KEY `ix_call_caller` (`caller_id`),
  CONSTRAINT `fk_call_caller` FOREIGN KEY (`caller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_call_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `calls`
--

LOCK TABLES `calls` WRITE;
/*!40000 ALTER TABLE `calls` DISABLE KEYS */;
INSERT INTO `calls` VALUES ('01a2c5c6-f258-7000-aa30-0dbb88a02612','01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c1c9-c8e0-7000-a868-f06c7574ba43','video','missed','2026-12-30 07:07:59.450',NULL,'2026-12-30 07:08:00.965'),('01a2c5c7-30e3-7000-ac08-681c731cad82','01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c1c9-c8e0-7000-a868-f06c7574ba43','audio','missed','2026-12-30 07:08:15.462',NULL,'2026-12-30 07:08:16.983'),('01a2c5cd-618f-7000-ac91-63af7527ca9f','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','audio','completed','2026-12-30 07:15:01.136','2026-12-30 07:15:23.173','2026-12-30 07:15:30.276'),('01a2c615-571b-7000-b8df-cce182583d04','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c872-7000-9451-3047a3b2f4b0','audio','completed','2026-12-30 08:33:37.053','2026-12-30 08:33:41.736','2026-12-30 08:33:48.224'),('01a2c615-8c5a-7000-bdf5-46097e4ce628','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','video','completed','2026-12-30 08:33:50.685','2026-12-30 08:34:00.296','2026-12-30 08:34:11.180');
/*!40000 ALTER TABLE `calls` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_domains`
--

DROP TABLE IF EXISTS `company_domains`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `company_domains` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `normalized_domain` varchar(253) NOT NULL,
  `verification_status` enum('approved','suspended') NOT NULL DEFAULT 'approved',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_domain` (`normalized_domain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_domains`
--

LOCK TABLES `company_domains` WRITE;
/*!40000 ALTER TABLE `company_domains` DISABLE KEYS */;
INSERT INTO `company_domains` VALUES ('01a2c1c9-c84b-7000-afd1-e9158aaeb302','northwind.example','approved','2026-12-29 18:34:32.813'),('01a2c1c9-c84e-7000-9333-2bf24c6903e6','bluepeak.example','approved','2026-12-29 18:34:32.813'),('01a2c1c9-c852-7000-b0b4-e461626f1721','harborpine.example','approved','2026-12-29 18:34:32.813');
/*!40000 ALTER TABLE `company_domains` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `conversations`
--

DROP TABLE IF EXISTS `conversations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `conversations` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `match_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `last_message_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_conversation_match` (`match_id`),
  CONSTRAINT `fk_conversation_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `conversations`
--

LOCK TABLES `conversations` WRITE;
/*!40000 ALTER TABLE `conversations` DISABLE KEYS */;
INSERT INTO `conversations` VALUES ('01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c5c6-8ac7-7000-b997-1434ee7d67cb','2026-12-30 07:08:16.994'),('01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c5c9-b5bd-7000-a164-5c3982659eb7','2026-12-30 08:34:11.192'),('01a2c5cb-7d0e-7001-9ea4-f5ae539670a0','01a2c5cb-7d0e-7000-b665-c1364fa68379',NULL),('01a2c5cb-b69c-7001-ae51-bd234a8cfdfa','01a2c5cb-b69c-7000-bb2d-fdc79c8e4d07',NULL);
/*!40000 ALTER TABLE `conversations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `matches`
--

DROP TABLE IF EXISTS `matches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `matches` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_one_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_two_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `status` enum('active','unmatched','blocked') NOT NULL DEFAULT 'active',
  `matched_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `closed_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_match_pair` (`user_one_id`,`user_two_id`),
  KEY `ix_match_two` (`user_two_id`),
  KEY `ix_match_closed` (`status`,`closed_at`),
  CONSTRAINT `fk_match_one` FOREIGN KEY (`user_one_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_two` FOREIGN KEY (`user_two_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `matches`
--

LOCK TABLES `matches` WRITE;
/*!40000 ALTER TABLE `matches` DISABLE KEYS */;
INSERT INTO `matches` VALUES ('01a2c5c6-8ac7-7000-b997-1434ee7d67cb','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-cba1-7000-852b-d04d7678015f','active','2026-12-30 07:07:32.939',NULL),('01a2c5c9-b5bd-7000-a164-5c3982659eb7','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-c8e0-7000-a868-f06c7574ba43','active','2026-12-30 07:11:00.542',NULL),('01a2c5cb-7d0e-7000-b665-c1364fa68379','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-ca73-7000-b599-91e03daaf3e2','active','2026-12-30 07:12:57.104',NULL),('01a2c5cb-b69c-7000-bb2d-fdc79c8e4d07','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-c943-7000-89c7-ce7f4b50b960','active','2026-12-30 07:13:11.840',NULL);
/*!40000 ALTER TABLE `matches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `message_reactions`
--

DROP TABLE IF EXISTS `message_reactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `message_reactions` (
  `message_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `emoji_enc` varchar(255) NOT NULL,
  PRIMARY KEY (`message_id`,`user_id`),
  KEY `ix_reaction_user` (`user_id`),
  CONSTRAINT `fk_reaction_message` FOREIGN KEY (`message_id`) REFERENCES `messages` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_reaction_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `message_reactions`
--

LOCK TABLES `message_reactions` WRITE;
/*!40000 ALTER TABLE `message_reactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `message_reactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `messages`
--

DROP TABLE IF EXISTS `messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `messages` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `conversation_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `sender_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `client_key` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `message_type` enum('text','call','photo','gif','voice') NOT NULL DEFAULT 'text',
  `content_enc` text NOT NULL,
  `sent_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `read_at` datetime(3) DEFAULT NULL,
  `media_key` char(40) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `reply_to_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_message_retry` (`sender_id`,`client_key`),
  KEY `ix_message_history` (`conversation_id`,`id`),
  KEY `ix_message_unread` (`conversation_id`,`read_at`),
  CONSTRAINT `fk_message_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_message_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `messages`
--

LOCK TABLES `messages` WRITE;
/*!40000 ALTER TABLE `messages` DISABLE KEYS */;
INSERT INTO `messages` VALUES ('01a2c5c6-f847-7000-85eb-1ed03830bebb','01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c5c6-f258-7000-aa30-0dbb88a02612','call','k1.2tUPQjpIOgg_5Np5.W_6EYm4W0JBblWAr321mDQ.aNYhI29_Zr6hCs8x4zYpW0WeE-twOLU2Gx_EYRI6fMo7rGIXgp_b1dPmXtE6CA','2026-12-30 07:08:00.970',NULL,NULL,NULL),('01a2c5c7-14fb-7000-a7d1-0e0c33391ae3','01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c1c9-c8e0-7000-a868-f06c7574ba43','1eb881d8-495c-4e0b-82fe-99940ddde2b3','text','k1.b52Sr1ITR90Eh0Zs.niE9x7gAP-WGGCY_b2AEhg.DiU','2026-12-30 07:08:08.320',NULL,NULL,NULL),('01a2c5c7-36db-7000-be50-3cd1b3873f46','01a2c5c6-8ac7-7001-a4ff-eef8b40ec217','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c5c7-30e3-7000-ac08-681c731cad82','call','k1.buVKlqvlsm5065Br.Eavl1sfuTCqbyzM8PSsSHg.yiLKd8pB0CI8tYPtunVVikFZdWmxH1BGceKn_644umgcn6Vu02rapdQC8YuQXQ','2026-12-30 07:08:16.990',NULL,NULL,NULL),('01a2c5ca-76e4-7000-83c6-f356ba4eb9aa','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','0adeb54d-6c21-41b5-91d2-d1effd1ae0e2','text','k1.HU3Mm-aQjdL3iFxP.7qq3TsrkNU-ihZkGLrgGMA.9fZLJgs','2026-12-30 07:11:49.995','2026-12-30 07:13:20.979',NULL,NULL),('01a2c5cb-e55a-7000-b453-180b7d4dd7f1','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c872-7000-9451-3047a3b2f4b0','31047134-7d2a-4500-a020-b0a06d3af61f','text','k1.bCF5BPDF3wlfpEUc.W331GHrrK90f7_GiI4u6lw.95TGT1gU','2026-12-30 07:13:23.806','2026-12-30 07:13:30.835',NULL,NULL),('01a2c5cc-2606-7000-bcdb-2a2246f9d0a5','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','e2acd170-61dc-4a3e-a5ec-9d0ceee89cd2','text','k1.6nWdrobzrggtSwIw.ZM4HveodNkdlrNsBr39o3Q.3SGqV-FDfIF8zsQW','2026-12-30 07:13:40.363','2026-12-30 07:13:45.576',NULL,NULL),('01a2c5cc-5569-7000-a572-e7e8cefb736c','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c872-7000-9451-3047a3b2f4b0','234e645d-434b-4383-9615-4fcee2c11a31','text','k1.7eOQKhHZQBA2ZX34.c_NjCUFU0df0X748X3fI_g.bPTjiXrexX70','2026-12-30 07:13:52.493','2026-12-30 07:14:02.236',NULL,NULL),('01a2c5cc-78fa-7000-b405-03f2e9ea2105','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c872-7000-9451-3047a3b2f4b0','53e6c67c-df0b-482e-b684-34244f3c47ce','text','k1.u307zbDW1iuwtPBn.qyrEQRQjNsdxeKUbVQ6N7A.I3feYsTRg3wm6BcnRqZJsQ','2026-12-30 07:14:01.598','2026-12-30 07:14:02.236',NULL,NULL),('01a2c5cc-9a26-7000-98f7-03acee716ee6','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','0565bd0e-1701-4e69-ab67-3e981be7afe5','text','k1.WYVbuX2eBnJiDc0f.Ae4lTRBJYvELkv8Qo0DOdA.jJTe','2026-12-30 07:14:10.090','2026-12-30 07:14:14.594',NULL,NULL),('01a2c5cc-a864-7000-89b3-9bf98efa9aa4','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','cea09eb5-e336-4b89-9a2f-31d0f62e95c9','text','k1.JGvdHdLzTSd-QU-t.2Gsh1b1HhlKoZ3pdEB0M1A.7P_VsnVZZCUEAgcuEnxv','2026-12-30 07:14:13.733','2026-12-30 07:14:14.594',NULL,NULL),('01a2c5cd-d365-7000-9b98-eafdb35c33ea','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c5cd-618f-7000-ac91-63af7527ca9f','call','k1.J_lJUDwy66a6neZc.uGvjxvgyG4F61ftkPg8S9g.UlT7YG6QN_qDNyVx6-NRkHJxpO11FSytEdpNFM5YdrVw1kn87BkTuJRS9ymHiH03aA','2026-12-30 07:15:30.282','2026-12-30 07:15:30.464',NULL,NULL),('01a2c5df-969b-7000-bafa-e23d24eeba02','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','0758c836-0bb7-4ea5-b75a-0e87ef2d6889','voice','k1.j756t0BZos-_P1YR.ON68imZKnXUjnj306yoZCw.DK9zfrkaEsSRr0nSJ4MG6FzepXhIWDZ-7ycBQYbjwz7fCGWxtj8lbLPK4bs4B1gKBvWlzyyrBM2YJSYKy502JwVcFka9w7Gr1Suh_1M0y5fzokCEJ-iYkc5gfnlUaeFn08SaTKXuz-PpN9PpVGoE1DVJ4H3mk9Lgn0iJtIPU4wGKiWATZQ','2026-12-30 07:34:54.370','2026-12-30 07:35:02.406','01a2c5df-969b-7000-bafa-e23d24eeba02.bin',NULL),('01a2c615-82c3-7000-be31-8fbbd6cd627f','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c615-571b-7000-b8df-cce182583d04','call','k1.A2acOwJZQBtVo-so.EIKDRQDEQj5RA2hpG5HJ9w.WgeZq0Wy0utzUN73-BvQXlGyU0oEe4Z-1oVQbFeTdhhw9z3sQ8eC_4V5z0wGe-gzsw','2026-12-30 08:33:48.231','2026-12-30 08:33:50.235',NULL,NULL),('01a2c615-dc6d-7000-b8e8-956b3c22a1cf','01a2c5c9-b5bd-7001-831b-c42d4a832f82','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c615-8c5a-7000-bdf5-46097e4ce628','call','k1.F1oI3IAeNzbyQKDU.9s5wxWumptfq2lQJBctkSA.0PMUuqqcMU65X17l1hx_QEtx0p0RYappVr9J1Gc9LTMRRhACkDdS65gy_86dPsIs4AM','2026-12-30 08:34:11.184','2026-12-30 08:34:11.415',NULL,NULL);
/*!40000 ALTER TABLE `messages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `notifications` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `type` enum('match','profile_approved','profile_rejected','photo_rejected','missed_call') NOT NULL,
  `data_enc` text NOT NULL,
  `read_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ix_notification_user` (`user_id`,`id`),
  CONSTRAINT `fk_notification_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES ('01a2c5c6-8acd-7000-bb51-06ac0ec4c09d','01a2c1c9-cba1-7000-852b-d04d7678015f','match','k1.flXCPyxncDutOEX_.EtbK3IJizou4Ns9RzlVp4g.36BuZgJ5DbHrjn1DfaNLU7ro3FWEYF_gGQkBpMc8RLmNGXRCYb5nNTG_mD5Bkfc5KeIOmMciTN15CxDrkjd5HCUkVH98NQ',NULL,'2026-12-30 07:07:32.946'),('01a2c5c6-f855-7000-879c-45364d1ac07e','01a2c1c9-cba1-7000-852b-d04d7678015f','missed_call','k1.qBxLzPtnu7eEaX6_.BySy_52kwx5SLcVWo_Wrcw.HAa6CByshZFCzVT5dkRiTD7t4k_K0jFe-Gybfh1G9qXi7u8e7SSoXs1j0O5Cp_7sGyay3abykw9V4SovBR9XB9DduwKcxA',NULL,'2026-12-30 07:08:00.984'),('01a2c5c7-36e6-7000-914d-3457d0339959','01a2c1c9-cba1-7000-852b-d04d7678015f','missed_call','k1.Pdwm4XYyAa1MzQ70.XuQC5RUfIfWJGUrjrH06zQ.t0QebZaA3FnEH9mbgokdUv74sxyxqb5xz_ytRxCgwyRhZfB52NZYVWIiLVqCQ3HRj21PLn4twvWBN6UTmK_c4Zs36helNA',NULL,'2026-12-30 07:08:17.000'),('01a2c5c9-b5c7-7000-8996-ef6a3dbeb7ff','01a2c1c9-c872-7000-9451-3047a3b2f4b0','match','k1.NwF0Mj_xbTGP7o-f.VnauDGIeIi_CRTBWE0ZS_A.B1qIbm-Qo82_rFpkl-DP9upf14PFbCny0ShU6CNhaZdwFmnu-nDMO6OT9xc3Jw_oRjG-v1uTDuHCmPRTGW7mLUXvPXmeTQ',NULL,'2026-12-30 07:11:00.552'),('01a2c5cb-7d20-7000-a9f2-4d1b047b5e30','01a2c1c9-ca73-7000-b599-91e03daaf3e2','match','k1.-qH-Cku04X7XieTh.QbE-Y44NtdBZRUynzwgMfg.OgYbqtjHvTmgFx1c1jvpUUb01bwcq4vOH9gzKHFYA029WBkxZFR5GQvxuSX4b9pep3zHLGyi6dNnmcyn4Xm895INKjRpqQ',NULL,'2026-12-30 07:12:57.121'),('01a2c5cb-b6a7-7000-925e-81c05a3cc23c','01a2c1c9-c943-7000-89c7-ce7f4b50b960','match','k1.ya4VtfHCJCfzOyFI.pyX_2nxhsPM3KcTvJ_aNhQ.F-ec39UPMfibXBS7KIqIiH31cEHMrG5xzGG9TOGobUz9Y0JC3UWTU9jfXbQOTVdcm61pvmz_KSo6L83g4To29lxugm800Q',NULL,'2026-12-30 07:13:11.851');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `payments` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `plan` varchar(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `amount_paise` int(10) unsigned NOT NULL,
  `days` smallint(5) unsigned NOT NULL,
  `provider` enum('razorpay','test') NOT NULL,
  `is_test` tinyint(1) NOT NULL DEFAULT 0,
  `provider_ref` varchar(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `provider_payment_id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `status` enum('created','paid','expired','failed') NOT NULL DEFAULT 'created',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `paid_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payment_ref` (`provider_ref`),
  KEY `ix_payment_user` (`user_id`,`status`),
  KEY `fk_payment_plan` (`plan`),
  CONSTRAINT `fk_payment_plan` FOREIGN KEY (`plan`) REFERENCES `plans` (`id`),
  CONSTRAINT `fk_payment_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `plans`
--

DROP TABLE IF EXISTS `plans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `plans` (
  `id` varchar(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `name` varchar(30) NOT NULL,
  `price_paise` int(10) unsigned NOT NULL,
  `days` smallint(5) unsigned NOT NULL,
  `swipe_limit` smallint(5) unsigned NOT NULL COMMENT '0 = no limit',
  `swipe_hours` smallint(5) unsigned NOT NULL,
  `on_sale` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` tinyint(3) unsigned NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `plans`
--

LOCK TABLES `plans` WRITE;
/*!40000 ALTER TABLE `plans` DISABLE KEYS */;
INSERT INTO `plans` VALUES ('basic','Basic',19900,30,50,12,1,1),('free','Free',0,0,20,12,1,0),('medium','Medium',39900,30,100,12,1,2),('pro','Pro',79900,30,0,12,1,3);
/*!40000 ALTER TABLE `plans` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `preferences`
--

DROP TABLE IF EXISTS `preferences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `preferences` (
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `preferences_enc` text NOT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_pref_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `preferences`
--

LOCK TABLES `preferences` WRITE;
/*!40000 ALTER TABLE `preferences` DISABLE KEYS */;
INSERT INTO `preferences` VALUES ('01a2c1c9-c872-7000-9451-3047a3b2f4b0','k1.Gp9_Hn1oNq1bIhYv.Y6fcFZIBm0hCgwU2etS5MA.ePeVzUbMQ_pcyiyL7-OkAw5O7bMli9md5INc-YVwyS4HivmBC5ReELW5boosRfndzhcweNYJyLnWSxlNZbT_RCvciNvokoTdCUQY4NwhYpQa8Uet15voCt7MT03UY1opnkQWXv7AohWi3x1VW1WjZTiLIRA','2026-12-29 12:32:36.574'),('01a2c1c9-c8e0-7000-a868-f06c7574ba43','k1.bZ1EQ41mfgR7DSqR.qJzomm9OUZ_--W3x7NXiPg.3gFLMDzcEYfO_fTWup8Y-kgfkkL5XCuFmC4yyTmhqvvqmfWl5MNwSpXu0DEdjwY9hf4ZG4x0y3WncEypoeESY5EoGg-utH7FR9RlWDY7A80D0XfQ1lNP2-CCRaghnVqxn6kbdZI0ymWxNXzQsab3P48D3X4gjyYlT2ASy64YxhoMxA0O9HRAeA3mZCrvotltIrK_zWpDHAG47_9cHLvtDEjUxNPK5WYJ_Ljd49UeGzCZeMjQVD4uIVUWsb1bsq6b24_yDOLza5HHUFM_GA2EtlB7rQpTi-_PKUzXdfGQoWnNyzRhdhOL18wkhRCsjAghEgSOco1o1_gI4ucqi5ZOGKl2cDm9d-LhC7ZqAy7eTSYw_7V_si1wAsoRl-XqpgReaiuQ4ob_DWEr7tBsMevQuq8','2026-12-30 09:23:01.966'),('01a2c1c9-c943-7000-89c7-ce7f4b50b960','k1.qKeAug5TzNOjA4bE.TMnkTuYGYM9V-54k11fYoA.NQvw6NLk1GVFH6xrFZtwP0TW5XvaEBzktuxJ2NTmKPQBl7y9H3a7WfQ872jl0fvB7GSvyjsxzGAQCp3jS9qrmbAY6sH-ZX_E4ngrBDx6Lhj0R7SZMDdlMk1JQJoj8MUYMhmRUttx5IOxgOE1tAvkcpjRiJM','2026-12-29 12:32:36.776'),('01a2c1c9-c9a7-7000-9a94-f3b8a4a35a81','k1.AecaoAKWRw_oBmh_.cGEyRihfruPOkKvYrRoO_g.-C2WVykT9g4bktXaw4bTgx7EvkyvYlJ3AjJhOhut-c5U18nv1-m_ZHjBFMXL7n7FK4qWbgiZmWintK4cwiFWQqqquwdm37ixcVFgY6FumIVjTc6Jh9uF-2SwyBVmCoz7VdRuJLwppNvr42tvnK9qwTT4Nlk','2026-12-29 12:32:36.872'),('01a2c1c9-ca0a-7000-9029-d2ae8d074dfe','k1.uGLWwY3U4lNJCTGK.z4C1KCaIV_4AOe_8KVwByA.P6t1VDatWwTZZirgxZ10tqc11kBb7Gj3pgqG8iLphFakjZQsOneIA46XlJSWUS4gUiRuYqgzcApUZvd3AbKk5Z8VFWqaeGjBQnBxLit1H8Tlo9wzT7UDCYweu6h4ESD_qAvcEHMf1T2aJqXewo3XcK29qaw','2026-12-29 12:32:36.979'),('01a2c1c9-ca73-7000-b599-91e03daaf3e2','k1._r3METapUvOT_u2A.JnhQDlTXTU4gGsWqwdnnCg.Q-IunN9daw-pttdSjKV7QqaQ3YRjU2YSDm_1v2AgVf8aOLfflF5rRX8Vz6QYhwH8x7x2dEZ-HY6RB39XWkRJYAa4I_u4UGd1O2SJEqvdAr8D-9m46IBUDaxdTznSlSgV-yxMxqaGKcsQwFWAf1QBJ87mMsg','2026-12-29 12:32:37.093'),('01a2c1c9-cae4-7000-be1d-eab03af636cf','k1.8dGML5GMu_1tWbXk.p_zeJoC3VzashJdyRGljYQ.ST6_gwPSSoIaUstb0_BMpSGKb4IdSXFc2s5vYh7mV-EVcqym7MHxigOHmVMolklpTmVRLspWg_iJ0TDejQpwCQY342FmB2kBEvTdQkRB5zxoIBlOhxjNWSTw7P_fOx00cGLD4F1HJuwu_HX9p8WAhZjC0bE','2026-12-29 12:32:37.186'),('01a2c1c9-cb42-7000-8fce-13d514d3570e','k1.Z252N4Ait9oaw6tM.ftvBzMt5VeDmYBM6-x4uqQ.w7IRtDjSwH5-vHV1mRMPLr32Av2vz1_kxcn04dHEHU1vtNuCM7rPZR3c4VP4K1ait7eBqZKOcrkBr2U1xbVAHGaRjEfHsOw4gE95GzCRre0GMPlCBctxcfMJ-K-3R_p5HWNypouzYmg3BmIEQaomBpbNjDI','2026-12-29 12:32:37.281'),('01a2c1c9-cba1-7000-852b-d04d7678015f','k1.b28KLO0-BCFMY-iC.hVQEOGZFN3l7MzkV8O1bYQ.8Lx5RAJqJ04flYH6oNwK5kHeLw8K1A2B-EqYydZKWFtl73Q9aUhe0kDzGcSneYKTWWNuq25W5eIRi3hICItlTaaD2axbVmF-fWUFzREV3h02DyXP4CJ9by4RWNoi2gxZdG312Db4jiDbsNfGMiyh7MILVwY','2026-12-29 12:32:37.387'),('01a2c1c9-cc0a-7000-ac84-8db2643d14a3','k1.Ae3ecs6VOWN1iGeZ.ztjLEwnWHPe8CGcPVVjEVg.Q06CF9RVolgclW4ogLcgott5KaBy_2bXHhBsMOhFliO6QNPjREKHQUEX3FMIrqMJTc3-iHsmww3KDThWarYYrqiV00-xCP5x7H4g6OsSDEn8j0VG3Rhv9kl20muGaCpfLTZksQVWBwWXnMeLO8X1pVv6rhc','2026-12-29 12:32:37.483'),('01a2c1c9-cc69-7000-a7ed-4a011a0375c2','k1.I76fs9rE6-td_b_6.aFcL4Pm17-_uAgqYZZqrOA._XABWleG9wC4X1jyaVy04D8yMDLuYoOcewC5Kkb1OnWicIbLBU9Ww9zbpah1qMYgMD-DIRKJqfJ8_duMY8WRuLdvF1ZiWexFv1x1ILzM43kN4S28AKKOn4g_VGnxtr1bEQLC5VMzfhwI9UG9kP2jdn7uxqk','2026-12-29 12:32:37.584'),('01a2c1c9-cccf-7000-ae2c-238dc1e28eee','k1._UAw7hTldVCVuhiz.3BvZcAAAyEzBppbWQABP3A.Y5Y3ff-2BlJ7eecCyHaC3ZcoGTl6WVw5yJ9V3kZSLC2dcC7aRbP7U4AP2Gz49n8BfxaaaJdoOEBQyeTI-KUK-TSHXgONtlaN1lQaNc6f4vtMeTd5szWSMuTHs19oh3IfFGIJXvX-WTZCNOJi0NnYrwOdS8k','2026-12-29 12:32:37.691');
/*!40000 ALTER TABLE `preferences` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `profile_photos`
--

DROP TABLE IF EXISTS `profile_photos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `profile_photos` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `storage_key` varchar(120) NOT NULL,
  `sort_order` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `moderation_status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ix_photo_user` (`user_id`,`sort_order`),
  KEY `ix_photo_review` (`moderation_status`,`created_at`),
  CONSTRAINT `fk_photo_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `profile_photos`
--

LOCK TABLES `profile_photos` WRITE;
/*!40000 ALTER TABLE `profile_photos` DISABLE KEYS */;
INSERT INTO `profile_photos` VALUES ('01a2c1c9-c872-7001-94ec-a6620204f8b3','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-c872-7001-94ec-a6620204f8b3.bin',0,'approved','2026-12-29 12:32:36.576'),('01a2c1c9-c8e0-7001-a70c-5b182bef9edd','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-c8e0-7001-a70c-5b182bef9edd.bin',0,'approved','2026-12-29 12:32:36.676'),('01a2c1c9-c943-7001-a8ce-08667442d72f','01a2c1c9-c943-7000-89c7-ce7f4b50b960','01a2c1c9-c943-7001-a8ce-08667442d72f.bin',0,'approved','2026-12-29 12:32:36.777'),('01a2c1c9-c9a7-7001-b154-51bbe07e155c','01a2c1c9-c9a7-7000-9a94-f3b8a4a35a81','01a2c1c9-c9a7-7001-b154-51bbe07e155c.bin',0,'approved','2026-12-29 12:32:36.875'),('01a2c1c9-ca0a-7001-9c50-85eb3db0e536','01a2c1c9-ca0a-7000-9029-d2ae8d074dfe','01a2c1c9-ca0a-7001-9c50-85eb3db0e536.bin',0,'approved','2026-12-29 12:32:36.980'),('01a2c1c9-ca73-7001-aaf3-e03df3f1becb','01a2c1c9-ca73-7000-b599-91e03daaf3e2','01a2c1c9-ca73-7001-aaf3-e03df3f1becb.bin',0,'approved','2026-12-29 12:32:37.094'),('01a2c1c9-cae4-7001-aced-3b341704e288','01a2c1c9-cae4-7000-be1d-eab03af636cf','01a2c1c9-cae4-7001-aced-3b341704e288.bin',0,'approved','2026-12-29 12:32:37.186'),('01a2c1c9-cb42-7001-bd1c-6b33fc4cdf4c','01a2c1c9-cb42-7000-8fce-13d514d3570e','01a2c1c9-cb42-7001-bd1c-6b33fc4cdf4c.bin',0,'approved','2026-12-29 12:32:37.281'),('01a2c1c9-cba1-7001-b06c-47b3a7f5981c','01a2c1c9-cba1-7000-852b-d04d7678015f','01a2c1c9-cba1-7001-b06c-47b3a7f5981c.bin',0,'approved','2026-12-29 12:32:37.387'),('01a2c1c9-cc0a-7001-bffc-18d249bbb24b','01a2c1c9-cc0a-7000-ac84-8db2643d14a3','01a2c1c9-cc0a-7001-bffc-18d249bbb24b.bin',0,'approved','2026-12-29 12:32:37.483'),('01a2c1c9-cc69-7001-9f3f-0615af4e40c6','01a2c1c9-cc69-7000-a7ed-4a011a0375c2','01a2c1c9-cc69-7001-9f3f-0615af4e40c6.bin',0,'approved','2026-12-29 12:32:37.584'),('01a2c1c9-cccf-7001-bac5-56079da862f3','01a2c1c9-cccf-7000-ae2c-238dc1e28eee','01a2c1c9-cccf-7001-bac5-56079da862f3.bin',0,'approved','2026-12-29 12:32:37.691');
/*!40000 ALTER TABLE `profile_photos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `profiles`
--

DROP TABLE IF EXISTS `profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `profiles` (
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `display_name_enc` text NOT NULL,
  `date_of_birth_enc` text NOT NULL,
  `birth_year_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `gender_enc` text DEFAULT NULL,
  `gender_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `bio_enc` text DEFAULT NULL,
  `profession_enc` text DEFAULT NULL,
  `designation_enc` text DEFAULT NULL,
  `city_enc` text DEFAULT NULL,
  `city_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `country_enc` text DEFAULT NULL,
  `country_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `languages_enc` text DEFAULT NULL,
  `interests_enc` text DEFAULT NULL,
  `intention_enc` text DEFAULT NULL,
  `about_enc` text DEFAULT NULL,
  `visibility_status` enum('visible','hidden') NOT NULL DEFAULT 'visible',
  `moderation_status` enum('incomplete','pending','approved','rejected') NOT NULL DEFAULT 'incomplete',
  `needs_review` tinyint(1) NOT NULL DEFAULT 0,
  `moderation_note` varchar(500) DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3),
  PRIMARY KEY (`user_id`),
  KEY `ix_profile_discovery` (`moderation_status`,`visibility_status`,`gender_bidx`,`user_id`),
  KEY `ix_profile_review` (`needs_review`),
  CONSTRAINT `fk_profile_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `profiles`
--

LOCK TABLES `profiles` WRITE;
/*!40000 ALTER TABLE `profiles` DISABLE KEYS */;
INSERT INTO `profiles` VALUES ('01a2c1c9-c872-7000-9451-3047a3b2f4b0','k1.8MASVDzFKBgKfDfJ.UgBMDtGMNm9nWOYEaahpFw.lD9w','k1.QE0jhs9rR9l5p8hz.W42e17bMZmREzkiRbEJoeQ.09WkCMJIf8w5PA','339f838872d9af223d92e92a58e0697ee50825e65bcc5316494e848ad0908ca7','k1.mk8VSaxdzmVZDNFj.tXxrUFcSUOeCcqq2mmd19Q.gfoFxtY','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.7QHZwfAuE1U8fPxn.zwIMW5N2EMyeGGljdQ4cXg.7pWaqCxtyFhvcxCEsjtJdA4KfGlRxftXkFRAPkzX_f3EjYVL-bWRZvRf7I77nWp27vOXs51v4nwItmo','k1.G7Y-VkRVnDXsYJvB.DJnKBM4GkiDczzAg65G9wQ.e3ZkbvYuqyPkZW2MMQMmdQ',NULL,'k1.OqYUWSgSllu_yEZM.5-Tw5-kLOa6vMAk4JTG_rQ.WpLtbZwWsw','903c60cc9e28333faa89985eb2f1cfd637b0e97aaa5ea2b0f0e4214abee36b01','k1.nthNc82Tqhxie1AU.W_Zyg8OR_PjGMF5qFHZeIw.MqM','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.bb-qDQlpzwUPBath.hW3ou73an1h-lVXo6piGtg.xFhjBjNxUSQ_Auk','k1.4oM2CcXdIs6Y0WXP.XN5argswWawr6JKAc1JaIg.0v0VahIw98PsU41XlBibF4HtscrjjIGIk35b1t7JRhYfrhpFL2V-AbFyZpOHiZh0','k1.52dHnV6aZL-Q3DSG.YXbaDV2zCA8lHH8FqCS0pQ.zEWXD784hsIP','k1.h2K9Xk77yB0qxBC8.P1Xwp5DwvZuMLc6dCX6BJA.NdnmlUk9PPOpqjxPe6KqHq6X3n7opf6_ixz8nH-RKw2w3UxPg-68zDirbH56x-7Xlqqi1L3w9-PgX7sCJ3DK4kX8FmKIkuCHh3C2lmjvgIInZGfr7WQdf2jFR23eGYdJ1b72kvbj2yUZOJ2nynoNyJzfuyDCyG7i8Z39L-XpXRk-_1z-exg5nTeKSY_9GqGeWQzARleI4sbRGJsDmSG6LrfUD_Y','visible','approved',0,NULL,'2026-12-30 07:52:17.367'),('01a2c1c9-c8e0-7000-a868-f06c7574ba43','k1.C4cdkRNy5i7-Hlxw.Xzk5K2I_h7gZ6krrLpDQmQ._t_v','k1.h25pGpm8ESMbOl-r.2OL3EWCVCA9Cese1xM2iFQ.GQR0EgWY07U2Ew','1745b4a246295e28b267f05090ee133db9c60e01e189233a6b9b179a6fc4dbcf','k1.Qs-iqSMIvzLpqLUq.B58d0F6WhNWEJgaGvjykWw.mI9C','cf2d2b5d57abc62bbec635945e11b281caeea7d056a09256a85f78eaa6181856','k1.wZa1Z4oYK0MXzhcT.RoRmJ16oTyTRu9zf5xm99Q.pOAIenNagZ6VcXZdWbxNy6LJZKgiqHEADz5dOkP3v6vuQaCtTRmAlQZ5FLiGrXUKTTvW8711oA','k1.ilG6od2d8PEpkq1v.wSEFOVLdsjkWrQ1TCC8quw.o3oc9LZ9181VkIE',NULL,'k1.Nqat5fPopvVxRWq_.SHmmE9ldh4KVLturz8i7ZQ.tgVz3rlqTfoq','6ba2851c69464a2f4dfbfde20d7fa5efc9df4630bcd0d786fad0df91f3ff9fc9','k1.QwC7qp1ma19dw81g.SUN6E259MBMoF1uNwTtxWg.5bA','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.vtIT6XVw17Og5pn0.qYA_Ofyiet6Af4vDAl2aKg.9GfuIdKYXjVWCwE','k1.1tHPIvZcXXnMKb7H.jKhOzPLiYg9qBafEvXnHQA.QsCZZX0Vn1y6kRvELvDua8j77aMIp2Ea8LS7SyfEP2R8_8x18nypbPuc5SFEM4I','k1.a94-_kF_jwxSxJEE.odxDrBDFrKObJtNrWLI5Og.AqnYPQ','k1.achzShwkCbyzv79P.oQ7NMgDn-jAo_KoPSwkzPg.j7z8EpFHZXLiGsHX8DBMAjpiZHZSWTfvjgefcmp6cANg7RtOwrmfRCD3HR9SwV8oQ1GomIy5z7tYX-ovaIG0FOHkpIeAcOGkULPsh_o1Q3BnTwUFke5brMryZwmqVTuAGC9KGM8d-NkRbeubareg-de2Ttisya70zffU0gU-Rniiz_bgL8KKE9lrrPD7bYZ-zdS_xABVMYz4mFHtDUXxppfN','visible','approved',0,NULL,'2026-12-30 07:52:17.374'),('01a2c1c9-c943-7000-89c7-ce7f4b50b960','k1.SciLlNzcJU7n7Ho-.hn9ICQCtSjnI268U2fCzSw.yR1qnA','k1.GPfu7Ge8C5LRg4Bh.f2puFyYg7WQBl_4zFhREaQ.pvQ85oF-1NeVMA','9dc6d8259f1a21ce83a32536ad611fc7b20b881095c4ed24be89428420810c6f','k1.dYowTvUD03CNVjxZ.2aiOICi9209wvttLLgjL9Q.85PQy0U','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.tZ6KNdgVB9P-qNxZ.1XBX0BaYxIU09C8rQ3VWSw.LMJO5YBdgqBlGRhNc2Dza655L3Kf_dQp2_zuBuPrsuR-A2U71Rabzf5bqORP8yFkvkaVx7r_','k1.e3WqH0_tJQWHehO4.BeyXt-9eTQExQ41hBdzlxg.BbEJoN-e8zvVSlwL',NULL,'k1.F3P7lWhj5HsGgTh7.eF04WIW8opRLneYsgdUBLQ.sidflYA','bc3a3a858f2d400de926061fa8036b75afe8229b389abe1adf529d43aa9181af','k1.gZm0cCo0EYAnyD2u.tevNgwJV308-zxupWool0w.FPY','2a18398ba347fb94fe425bf05289fb77ff37d4ce1828a2426bd6cb3d024b1775','k1.YAkwGAknxiHk--jW.L_SyCEp0PuvS8K2Zf9wbKg.hYSqLFouBrOW_Ik','k1.yl2Qkz1cUEGDYt8P.sJ4VunLR_WPuUo6pHbQCiw.et6kLFWL6FC24aYiVMDxOEHCQ3kj5BDTa7Ct_ys2qRUt4grXrNKVPiRhwuJelRgpU_mWl-nBn0aFsCYeig','k1.9WMUi1xGgWU6Lz_g.JXN3ZDnEXx-SZVRKAyV46A.XozOkw','k1.M-GO-hw4u9wKyot3.xhrNalC6LoEntYM8vTfbfQ.jwjypLBBLjmZTwaEUGpccBeOaawgmfZHw1zbyKckeUxDR6xOyUEtBbdaXsJkD4EbwowWrttBtK00BYuz4bAy1joe1JB4XsFxlZroDJqNjRznGSpDJt4XqC9UG_KdHupqmr0UjdJ5QPwSQt5aMmz_fgHmhKGF_nxCmlzfY3vPGBnpOMHR65nDtPu6lL1YMzio4rdcOuC21s7AKL0z3AUDXkMxAmBkwETwEw','visible','approved',0,NULL,'2026-12-30 07:52:17.379'),('01a2c1c9-c9a7-7000-9a94-f3b8a4a35a81','k1.Fut9nUwVN_XMsP1H.8qavyJ4sTSPHDJP0I6fRRA.wwh5','k1.-FzoEsAIwwyxbXvJ.irW_gxdS2B6yXpJJ7S0JMg.sh1__4X18I3OqA','b3d57c81d4b1e02b264c33b68acc071119cbafc12ecb2d998dcc63667c49432d','k1.fyxFi2CVHepkvV3u.ifO1sh6cgYhKh7mYcYsfNA.czHT','cf2d2b5d57abc62bbec635945e11b281caeea7d056a09256a85f78eaa6181856','k1.lK1dqmzcd9VYV34Z.pk2yvU5hK8SI0FWwIOqsLA.TCe2HG930omWO4Sn1zSvd8DY3CGb8CKdxP4uKecbaeob0YyvgYJ4xhtDwD2aHg','k1.-McUSZ382XXmAILL.qMDCXlt-XvxlRuSjMlbutQ.l4hj4SExpzfX',NULL,'k1.nwzPVfa7hZnxhzmV.dZC6J5VHtIQcmv50xH5Gig.9hYiA5mmNA','903c60cc9e28333faa89985eb2f1cfd637b0e97aaa5ea2b0f0e4214abee36b01','k1.M7bnSm7b36tM2-t7.L5vLctcdVhO8Ej4rbcEu-g.Gsw','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.LN_16T7Y2KcMNgEc.m0Lj8CjzWBoSPnPqqUJtNQ.tKCbWN12MqM37k4','k1.uleMKAeK8ATgdq54.FHD68HQWB6eiEQBJ6t9-Wg.Qud5LKtGuDF5V9fm3HRQ87_5Kw56z1rvnRt1bwnGJ-WbiEvksZUmnllh4yHDHE6XFsU','k1.WZULaEQRiCQnagzv.sSZ7gHWcVZSEeCh5PQ9iEw.knp9oDmXcc2K','k1.4vQPF5qqcWqV20ei.2kCmBnIPZDTeoI_PErWFeA.JlDOJhCLZCZs9FFDEI_ppdM_6W7sqC9OhTInB3aVKyFDvpYMQIP7DYmokbALHneZE0ro_5IP13_O2fpxW7uiAuk83WYAjuGXC6W_YzWiFlvLn-r-CINVMYhp2ZFfxk9K8-dhv5gi9jAgOI1dP3jiU-z2VC1KRznj-Z9hDDkwEZffv1b_rZW1eJMv_H9yQl1KxfetHf69DOfJWAUXV-1nW_Dgrw','visible','approved',0,NULL,'2026-12-30 07:52:17.384'),('01a2c1c9-ca0a-7000-9029-d2ae8d074dfe','k1.a3eNKVz5-87JamKy.Nf2aXKaXsamzP8ynt_sYOA.fcRUNBXJ','k1.9ZOTkPY27Bv85_dV.Kz4r_bkQ9dxQpJXfyqOA-A.ll2zqneVBQXUDQ','c77dc1e86c6186a264dd8cff9a64fed15283f1256c2e47bcb66d41c1841ac23a','k1.IgNc7Ykm-U2QSPfk.CZKaFBlMM066sfagmX7qhw.FUtTrhw','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.zadyD_wwOQAMMDOs.luYAs7z1tsxq4_xi6661bw.XcoMnJE5dW3FkxtsOs-90raiF5Od-eDdhHKPCpPcfgjjZD7dy9-gIPMDuphQRWgsOuKK3qMX0pc','k1.13FHFqHvj4ierD8-.8fcSXwKxW9pHUwfLN87ldQ.aBEz23Ia',NULL,'k1.CYfUkJlqbwrzJiGX.cZlTykdaYeqyh6J5tSr6Gg.4_Y69Q','d8e2dfe8c46e1e9fcad8a7d34470dc62c8800c423ad3ada96a6f5d07143181b9','k1.QiWcsIGmUow5OrP1.5dybImcB1ubHW_RXv3lVYA.L78','8a31f3a107c3300288420e55e1a4ac55a5fa18ee51e937987ab34d4bc281fba5','k1.8IkcQh4SHn73rVg8.aB-Jzn8iH9zPY2iFG4_6jg.Qfe9WZ1IrjjV_hg','k1.2uRkFjV4CqUQcRM1.fi1XOGu0asxCHJ0xVGY_bQ._o6giV9lheOV5p94aNPF6U7Gg7rrqxIWX4KwcIbTIYBhFojftS5YHzLKfeu_2-2OrfeLTzUm','k1.CnDRqqnbOi2ymiXx.B2NMVh85AVWDDcrHPUn04w.SI-Tc2mD4gta','k1.g8ZuHwDTd99C1FGw.k3L14PjdhNHNbALbnMmuBQ.zmXw5T0bXHNFcdyDuFwrbfNtfH9Cx-KRmXLhyakgKkLjETYMAaKZimrcKe8K-JcgEB0qw9xTKEcql05wdRTIBjW7zEXJ18FcmiQCNaC3gbhMxXketdlT8GqZVMEzG2HMH7YXajubhWILpVZbVA17Y_QEXeNADy_zLEUt3s3E430eDZ-xLGtGWa6xNqXrQ3mgXehYagGKzF3dPrAJdLunDMpWgpYwfDvr2w','visible','approved',0,NULL,'2026-12-30 07:52:17.389'),('01a2c1c9-ca73-7000-b599-91e03daaf3e2','k1.8VnkLoL5MOVtY6P7.zEmh5fMAQJvRI5kad2t3kQ.KvwQ','k1.IwoOzfpegGpGUhYE.ZbmVe4SqLI9ZQKLPYrqXwQ.kTn4qoyC3p-ZwQ','a48b5b1ff776869fa0088a5456140a1ff822b2afdc06968c3eb8d405a7f1da64','k1.fLvOI1W8XsADTSR4.dQPaJjAG1TeTfnwsl5NtHA.tMgxYbw','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.TgnDpNAEqIYwZLG0.tD384CTLxRP1stFVrAVV9g.W8DRN9BOsKwve5WBKiZ_zXDFaBvdy-lqLEotdhaooPNLz-LA0GQUhyjMjMVPaa3KYg','k1.Ys7xLSrfpOkyAUCl.IVpoEvv_oW30CodyoDaPRg.WK-q30yIJgEbHdODLU9xzXM',NULL,'k1.ygX_LQ0S3y1_GcNL.q5qSMNfjjI2sHqOVSEnjUA.QEfKx5EKNvCM','eb99b0ad729e9ec5f0ea12dbda37b1c961683410472485761695e6eb2139db9f','k1.-1N6qMpWHKyaOeXk.r98R_tLzg-F8uytr4GihZw._5I','a801726bb5c8fd3b431b9b5b735fbacac56782f39b5fd305ed5b700ebcdcef1b','k1.6xeJBGxgjwujKX54.OvVfwwsFXrYBpUWIk9OnmQ.l1LmhqTzuFwKArc','k1.QKw7wq2QySFivkXK.Eq2K5CtkKQYWwuWsALeUtQ.6TWYPnmSxcO6YIzgSwHTpqeWmsyqTsEDAeE5OtM3nCz1YQT4BoclLucbLnmRKfvS9o6Y','k1.X72fjgTMekwhFUnL._gibpjQv8bib6Sm_-bD6Cg.2vJsOw','k1.00nzLnKOILhhtD1C.coq8Nm7Fb73SaTIXd52a0w.YZ63UBPUm18uSEjvexi9RlrjxktP-CC2DxptShQbedo11mYmOmaTXL-kCszj1_ZSEwkMrNnMYcyhFGB1cIttWzWz5pjmK0cUFLJsZlHPcSO5IfpeXQ5Sxfz4APIPnoxbZPQWzgpgmg7xEAPXoY2CnJUoPyCqjM7gAU9-pYmdLhPk1JReiZDbq5Ttxpnjdsvoigqre5brUpuBhXWZYORRAIOqmTa__w','visible','approved',0,NULL,'2026-12-30 07:52:17.394'),('01a2c1c9-cae4-7000-be1d-eab03af636cf','k1.ZHW4rWixxlVznqp7.Vq_ZVIZRtBCdngk6gu416g.VOgiXA','k1.Nh0f1bZOoBOP3QTk.i0wVXEgIxBclL00p6vEROA.cK1loqVvUvOW1w','696236e8559a5e08ae695ea3dce638f74c3fbdc00dc41dfd9f78855165ee1d30','k1.K_PclXnyONHvAsG1.YRY55-XK9QJHGXsXP_0gyQ.8R2o9i8','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.TrbXgxkfzvaLivhp.Il-s501zzsehFrHSseBn7g._689cJjdSXSyN1u2lrruDn9FjkHf4Sat6GM0vzjnffntlIhR9CNn4E9JhAF_Fy2nwg','k1.GWY4eVot8e9hmD0G.rpgEEkTLIHa0BTMpVIXoMQ.JEr-yC30HpBi',NULL,'k1.E-495TWTma60ogyN.dxy0X1u7N8Lm30L1oVJHrQ.iqYX9d-7','663928cc5a070ac2787fc259f6f8d15a8b9917e9e6f3422502dcfb763b33c635','k1.hi9YzE56FQVcWq-W.8qsmj10IHxipAyzuTXJSIQ.H4s','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.JY0HS9Ra3Bv4Jua7.Nj3rmXtiE1nkH-yetM98nQ.D3J61UIOrEfkiDM','k1.qim3ynyiVm6xvUxp.9IZa6UibU1DzYRidCFOI7A.oGD21erhLVbusUMuKc8Amj7sxTCrVj3aMazKhHOPiBVdz-_VBpEescg0LMhv9d4BxsY','k1.Pt0Us0nNSpAJvpTx.mlh5o5hHZdoX6VWayU2OUg.jeFdCgsh','k1.933x6t4Sl2T-EF2i.e21NMpe4pGQkflCU21S-gQ.S2PA0RX2gUtmxxGVxZwG96y02c5abUR1bK7-2WxbWYEAjaIUIXaUSJku_CUvlqhVExu5TqjU62U6-vcEYRA7LRsK-SWGnwHqwGV7D09zb-gcbTPFrxSg-_CAYCUtDrODa-W3UOM8yyb9TJ4VyDfxuKJF-QTjBzljZsMYZErH9ZrlySc_5v9dHAFHDvlUYd0wH_9GCY6Rpjg0ecenHqT9Es0KFdKANmqJ9g','visible','approved',0,NULL,'2026-12-30 07:52:17.400'),('01a2c1c9-cb42-7000-8fce-13d514d3570e','k1.GO4BfhlVjhXA7y4A.ETS5OGlGI2tUKXLNBQDfkg._8E6','k1.ZKls9HvUkwU-cVYr._tQncRPBahMA-8BjJlcUQw.l8J0HrBParqjuA','6a7c761b21046f9a2d95273b4e62fb2aaf525525b53361fe2427a66266d64a69','k1.cmEyDaiviFf9nQ37.iPV9DJkAD7T6tOPd5lgKbg.i-wl','cf2d2b5d57abc62bbec635945e11b281caeea7d056a09256a85f78eaa6181856','k1.Z9HQTFqR7gP09PNa.o25eDWy7gKINMStbE6-HFA.5hu8faiGKSHmCloWZ1ZtBM5EpIpZUXXrJkvg20DnuAO2xC5_iLD-6NV3ozaMsWeW3mG5vByuc_A','k1.WpH3FJIca1A7IOIH.4I-bAS1fRcosfyYu1WC5QQ.tPw21kZO-vewxA',NULL,'k1.D74Z9lmmcUtd8ZKt.D9Do4_jaxFJ7V7MZKasaOA.cpn4-Ck9cEgC','92e03ee5e4a15566a25f7c2cecea0bfe0ad00f22eeb52626ee7ab6eb5afd8b25','k1.LlM_PrSefynmLhar.vOHag-JgjQy6gmrne8qYJg.7bM','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.VyspZ4CLg9qjhBo2.8c_O2cz9K59r6n6KNogNSw.sCjnK5PpOvqpiCg','k1.wMcUVj_5pdd2k7va.K7OjzvgM6_8Ym0pMdagHRQ.oBSWPll3RqU9TWfY0ox1AL32hdj_hft_niFJ_g60PW65fGFhwbsIHRuNDAoN2cNwB78Fmg','k1.rtzwywUkjB8jVsth.f-J2xsFSTGdU8cfMmtTCSw.zUF62oaJ','k1.kSp6_-7Fy9OhNh-z.nvq9GzRw_k9JLVAWSxjOrg.45JhnbF-6pEvMEiVT0OBgP26BGu1fU9GZb48GnpBGxHwj297TbblVa95ifkSNG_p-C-JG0M4fJuKNGhz9zr0kOMDQGhb_bsOhgsZ9oA0nXCoVwDVgE0OIaV-O_HeLtS_MrjeSBBCZefI7gGn6OqVEmop4w2aOdM4vAvSbnduZxWS7aT0G6vujjYvYMn6sCrJqWRth9m5M5ywqY5SmzUKvFyHyRPHOdbCeg','visible','approved',0,NULL,'2026-12-30 07:52:17.404'),('01a2c1c9-cba1-7000-852b-d04d7678015f','k1.xkknsWW_B50IaxC6.RS6DBZxcahimpCvG-UCjPQ.uvc6MQ','k1.zGn79DxfoUFUmfDV.xZFQXbhlhavhTC200oE_cQ.njgjL6G-ZQg2rA','a064deda9979b887fec70661f0c6fdf2196aeea933f61cd9a745b43325f8dc77','k1.Q3H13GET_vDV74bg.ltKxgJvbawvHTsnIs1Ep1A.kdloEjo','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.kbfk0Qluz5kuDkF1.nRFJFvucPQcmzw15zWJr9g.AxS2jPo5B8v6DmC5OTVhGvI7LZqwRcv__RsymBV7Uf76Q5Cm4HcR','k1.wsnpRuofVyPuVQ_1.J6KWQaWgKxQU2gEgw0bTiA.xX-Luone3ssDvw',NULL,'k1.2831d8cgiLAR9pgQ.SvccRAuCeJOWbx6l1Nshnw.fQKmpdwS','2d78c1d13bf1f13c32b98b17e19461ab4fb04d225e352a39eae0420b104d5066','k1.tt0Oc_uXau1TvCqv.mBLg-XTMNM32XwO_xdVQ-g.N8A','02c978b905840fa0383e38a3c00e3b88d210d2c587733da93fc785fd6aa675ed','k1.vhb0zna9B5mUaelb.N6FOP6fF-5IesRkiqGom0w.IopFVlxCc8e194g','k1.hR1QR2RP_EB-BmpN.P68uF_64QaS9iXfVD1BVFA.iSoe8tDq3wOja9SM-NCoNX8ASYo0EsTqMtUPgmtyBjGAz3TfYH-iDZcSmmJ0VwCxJ53a','k1.avEFS5sjt929PMTD.y0GhGw2klYYG-YFHucu61A.IcS0a4HvVqf1','k1.11nV8bgz27pCuIgy._GPgT71YZ3UM99CPHZXTNw.W3cach2fgruCdo66SChDk7e2tlmA9iUmJBmq95LW_sMzJrp09JQHoBCzmRXEiHPWJITiKplpgPkc8TqAbHap3wpqr8EKAn9FQNT8DRBjWt54EdVOiq7ss_5ZVc531Xd7wIPf3UCP4wVqSkEUmglQzQiPkC7KXhZ4YD0KFJED__PRF5iuMEuuOd0ywF3oe1S7F2dAhQHX-l29QIdvWX8Kt9WyUCGfbRTP','visible','approved',0,NULL,'2026-12-30 07:52:17.410'),('01a2c1c9-cc0a-7000-ac84-8db2643d14a3','k1.BC3UPi51o9GSz5Ko.8SDAtBfYLuSab9xmKGetSQ._kES','k1.T3PavjJkY3cDa-96.13C2TfDvaEjZcJFCx49hVA.DWb9K50XiqQj7g','4e42fa7d7665dfeb0d4e8cc1b44549e362784709dd64e436959968b5c714ac06','k1.8QY8bimuHibeT23O.ru3sO4X3l41o-iCw_vQsmQ.CcWcnJdkLRyM','5bd0d9812dea6fdf2e9379ca84b007b97778deaa1ba9556a6f83a96b14250871','k1.L8gKVRwF4mJBWQ-r.tSIFOLjrFizx1Hr3IFNYLg.T6Y2hcwa-tPCXlzO4zY4Y4xo7YQT7DXnChMXYYbtnjqHQv_XHS151RA','k1.KABJdnKMTj3HjeNO.MuAOXXdMzyPFupEg8Ema0g.ExQ32aA',NULL,'k1.V4P3Q91WtMhtrFk8.v8LYP_-aRnJKUFsn86ggZw.AEBFA7gv','7b99ea207b805dd9bd53a657a25f571deb43029a31ef7b78178a1a1c3cfbf554','k1.oGnIo4YabJ3OiqyG.eqUuef9NqnHBROrW83SJxw.h74','fc00b4f0aaafdbce836bcdae543a0eb0e93c01a356dd74468cbca498991a773e','k1.Qdr5BgxQRFD4qQ5B.Q92DxLeMZlKEUyKrXkc5PA.pLqQYeXI3u95Smk','k1.tBI73RoY-g7bsGcX.YKQu1GQ2Ph0kK1zyvbrt_g.2s9gApOi3jaKnfOC6hahXS31huBpm0UPkNnztc4Zo_uFCkpAIBsTXy0gAY4_7uwWjskeQBQ','k1.xH1OFxPgiGDs6ZX2.qUv0hc68E7gJtTiYbAQTtg._to7-Q','k1.F8gO7ExCgumURQw-.bXjXwc8ZpeV3jKpJYZ2Vkg.XaLiTNQ2w8tnuze3qse92TZM9qQexUelWh3bidK4CdnvT18fIkmM_u84Pl5v-BM8IoTu6CNkShj-kLEs9_4qNHC582PkdbvTCyC4S9PqW8dX0xzX5tz5yPypWcWQTJr81Dts3XP1cIdiGCp0v-egYEVlzSGgqIFFTs3WcMs902p2C56U5gfqoqOrnTYvC1wrWAql4BJq1iakTFkiBVg9LywpCw','visible','approved',0,NULL,'2026-12-30 07:52:17.414'),('01a2c1c9-cc69-7000-a7ed-4a011a0375c2','k1.FZ6_E-n4-JDf0OE1.AxCIpocWwCAdRwdeRVjieQ.egH4whs','k1.WEjctmV8f54uNAs9.vZ2PTVhCymY5WfkQWkm1hg.b6Dp6nF_swsUiQ','c77dc1e86c6186a264dd8cff9a64fed15283f1256c2e47bcb66d41c1841ac23a','k1.YzWKVVDHJ42wxGtF.VuN6RFJDwlYeqs5uIehA5w.JE5s','cf2d2b5d57abc62bbec635945e11b281caeea7d056a09256a85f78eaa6181856','k1.Bjgm24xskpIigRYA.HkS51K4szRx4jdCmdEqIIQ.Zj0IZyZDzdg2ZBHL5oIS5-79LC94_CXDZNFPEazkmVHhxE1RS19MWIACkZqreyW-uw','k1.MIvuFMl9cziknA8T.0rY5pGoIBgBaMVQV0LW9BA.8REqOlLsdwkWeg',NULL,'k1.gQpWwPZsQJQpkRdQ.9HZpOxKtPH3_Be_n0SgqRg.aO4M6y4I3w','903c60cc9e28333faa89985eb2f1cfd637b0e97aaa5ea2b0f0e4214abee36b01','k1.mY8KAtiX3YDo7B11.0F9B5kP4FPX2-m4K4uvz2w.LME','2c33d5bbf25946459fe3d6707b49dc5a3a274d74f151a262ed106e447a04557c','k1.oVE5iUJdS8Pnj_zj.sWSMrDGRUQ0c8Oumu9xi9g.sv95MMzqRIJpUqE','k1.VmsFcS9hL6MufyZR.R7QZit9zoxyo-6y5Cn9liA.gU1TSn5T8ZmUJBla4ktTv3R5n8eUkERUepChHwahmWzTIND2R805aL4o_Qc-v0ehKc63ZZY','k1.uPeUU6a6QxGZg2Tw.qyLUgTmy1Pr_d8_Kl_zgjQ.h9kOv33osEmc','k1.yY2jyTQSVdUuxgf9.cuZ4npYumkjjmmadilVEXg.ZoRVfcbJAL6W6WmItIE2CIIRkUg4JFAaRE6gXd6ECV5Im3GcvpjPh6_yjX2wNYJpT3bivqrUDbzvPe-D_UfnP-42g25t5HqtVGI23Rw9hKP5pY8VCLvYDuD1TNkqK7xHsbHP6_5YmRJx98_Pn52xzjHj6wd2FoFdl17bhE6V4ZV1Dlgs4bW344BGZals3_ALxDgCeU3gBh-cY3rzCUIZ14U','visible','approved',0,NULL,'2026-12-30 07:52:17.419'),('01a2c1c9-cccf-7000-ae2c-238dc1e28eee','k1.xdsOKtVxv8VZzWCg.zJVwhEy0pmjbcvZcBe7NgA.-Y4-Ayo','k1.X6cfBSZOQtwui5Iq.d-7W6QT5gKWv1s4x-0ykmQ.ylU7yHRUhlcBmw','1745b4a246295e28b267f05090ee133db9c60e01e189233a6b9b179a6fc4dbcf','k1._MCN82HcL8bkMATU.iZhZztRRRtcNqxbU_stzXw.-NjWr0E','847ddbc6b92a3303b1810dba2395b67bf7e8dcc031d5d156029137052ac7d7f2','k1.c_aFk8lxGb96-hp0.9C2JbhmLV3YPeRR0ddQkMA.El131ePiuuOjM-Bl8f1qnKO5lrQXFAbjwkiSogRniqjhx2vt2LRynciBhQ','k1.lw3AQpG1-LjVFFxR.qXKf7AeBNKAE0bRctrYWjg.9IdeXOBsd-mkdxDMQIS4',NULL,'k1.xYXwsQ7f_Putnpxk.VhVq63hh5oPn2HnnU-3lIA.B6p4Kbzs','2f922a5bcd449f60e77e6efdeb3b266e872f101276bfc3cb36e67f4226990a86','k1.VzAqOuLiEHyywqLn.B21sFm5PBMINT7VxJDR6Uw.yp8','ed8f9d345568545f8623e549c4b66f41edc229808e76919dc4024d16ede1e565','k1.rnR3kEddu2W4j-Ow.DoV5IoVMuBAtEGTnG2tDRQ.76Gcp7NcKvcl1a8','k1.vtZQf4PeBY79shi5.8xwHAWZAMGr7inozFN8BGg.EdCW6LtMUlzNeRXdhj9Dm7_sXRE8hRKVAqx5WcfijmJdeDYA-e3YSdIBiodnIA','k1.Gr_vR59kY624vlqW.7-wLjD94rngSERSyAjQFGQ.4qZdkGST-z0-','k1.54MeebbhNph3SnlQ.OfjUJ_1PjZ6nTOvvefj1zA.6oSac93NyKJj2qSh82ma18MpDdKfIsFJDaWrtFK5gpFu5SM-NfJCPyaFNNg8OQiFjtjieEcrwmF9KyLWYC98Qi-0p4TYIYgrao2w94k4jYd2zT7YwZXU6bwVmHexnWg_foW7AXH-QzpcF4WWcD2H2Wxsyo3guXTKeNpVhScPfQPPtWVhbsLcbqZlXsyL_Cj8DZK8-pthsIRce2xpqoqD1CAEyuY5','visible','approved',0,NULL,'2026-12-30 07:52:17.423');
/*!40000 ALTER TABLE `profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reports`
--

DROP TABLE IF EXISTS `reports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `reports` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `reporter_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `reported_user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `reason` enum('harassment','fake_profile','scam','inappropriate_content','underage','other') NOT NULL,
  `description_enc` text DEFAULT NULL,
  `evidence_enc` mediumtext DEFAULT NULL,
  `status` enum('open','resolved','dismissed') NOT NULL DEFAULT 'open',
  `reviewed_by` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `resolution` varchar(1000) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `resolved_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_report_status` (`status`,`created_at`),
  KEY `ix_report_reporter` (`reporter_id`),
  KEY `ix_report_reported` (`reported_user_id`),
  KEY `fk_report_reviewer` (`reviewed_by`),
  CONSTRAINT `fk_report_reported` FOREIGN KEY (`reported_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_report_reporter` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_report_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reports`
--

LOCK TABLES `reports` WRITE;
/*!40000 ALTER TABLE `reports` DISABLE KEYS */;
/*!40000 ALTER TABLE `reports` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `schema_migrations`
--

DROP TABLE IF EXISTS `schema_migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `schema_migrations` (
  `file` varchar(120) NOT NULL,
  `applied_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`file`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `schema_migrations`
--

LOCK TABLES `schema_migrations` WRITE;
/*!40000 ALTER TABLE `schema_migrations` DISABLE KEYS */;
INSERT INTO `schema_migrations` VALUES ('001_init.sql','2026-12-29 18:02:35'),('002_domain_only.sql','2026-12-29 18:34:32'),('003_chat_media.sql','2026-12-30 12:57:22'),('004_voice_messages.sql','2026-12-30 13:01:58'),('005_profile_details.sql','2026-12-30 13:13:33'),('006_free_plan.sql','2026-12-30 13:28:35'),('007_plans.sql','2026-12-30 14:31:47'),('008_payment_settings.sql','2026-12-30 14:40:43');
/*!40000 ALTER TABLE `schema_migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `settings` (
  `setting_key` varchar(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `setting_value` varchar(1000) NOT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `settings`
--

LOCK TABLES `settings` WRITE;
/*!40000 ALTER TABLE `settings` DISABLE KEYS */;
INSERT INTO `settings` VALUES ('require_profile_review','true');
/*!40000 ALTER TABLE `settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `swipes`
--

DROP TABLE IF EXISTS `swipes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `swipes` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `sender_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `receiver_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `action` enum('like','pass') NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_swipe` (`sender_id`,`receiver_id`),
  KEY `ix_swipe_received` (`receiver_id`,`action`,`created_at`),
  CONSTRAINT `fk_swipe_receiver` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_swipe_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `swipes`
--

LOCK TABLES `swipes` WRITE;
/*!40000 ALTER TABLE `swipes` DISABLE KEYS */;
INSERT INTO `swipes` VALUES ('01a2c1c9-cd3a-7000-a112-d54ae6e73a1c','01a2c1c9-c943-7000-89c7-ce7f4b50b960','01a2c1c9-c872-7000-9451-3047a3b2f4b0','like','2026-12-29 12:32:37.693'),('01a2c1c9-cd3c-7000-b077-a84ba6e4d1c0','01a2c1c9-ca73-7000-b599-91e03daaf3e2','01a2c1c9-c872-7000-9451-3047a3b2f4b0','like','2026-12-29 12:32:37.696'),('01a2c1c9-cd3e-7000-b406-3c4ac0ce21d6','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-c8e0-7000-a868-f06c7574ba43','like','2026-12-29 12:32:37.698'),('01a2c1c9-cd3f-7000-b48a-4d51ae86a2b9','01a2c1c9-cba1-7000-852b-d04d7678015f','01a2c1c9-c8e0-7000-a868-f06c7574ba43','like','2026-12-29 12:32:37.699'),('01a2c5c6-8ac4-7000-962d-1acb0d6078f3','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-cba1-7000-852b-d04d7678015f','like','2026-12-30 07:07:32.936'),('01a2c5c9-b5b2-7000-bc1b-52bb8dc5a96e','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-c872-7000-9451-3047a3b2f4b0','like','2026-12-30 07:11:00.531'),('01a2c5c9-f27e-7000-b5c7-9a7c4d7f38fd','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-ca73-7000-b599-91e03daaf3e2','like','2026-12-30 07:11:16.100'),('01a2c5ca-15f0-7000-90d8-35070f9a7554','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-cccf-7000-ae2c-238dc1e28eee','like','2026-12-30 07:11:25.175'),('01a2c5ca-30be-7000-81b7-be9cfde90b55','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-cae4-7000-be1d-eab03af636cf','like','2026-12-30 07:11:32.037'),('01a2c5ca-3427-7000-a3b3-445b45d5c751','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-cc0a-7000-ac84-8db2643d14a3','like','2026-12-30 07:11:32.911'),('01a2c5ca-3743-7000-8dda-1e16eb2df4f4','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-c9a7-7000-9a94-f3b8a4a35a81','like','2026-12-30 07:11:33.705'),('01a2c5ca-3ab7-7000-906d-c73415a86331','01a2c1c9-c8e0-7000-a868-f06c7574ba43','01a2c1c9-c943-7000-89c7-ce7f4b50b960','like','2026-12-30 07:11:34.589'),('01a2c5cb-7d0c-7000-abd9-3177fe7724dd','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-ca73-7000-b599-91e03daaf3e2','like','2026-12-30 07:12:57.101'),('01a2c5cb-b699-7000-bb88-a77d36377f76','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-c943-7000-89c7-ce7f4b50b960','like','2026-12-30 07:13:11.837'),('01a2c5f0-3c76-7000-a6bc-675ccc5f0fde','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-cc69-7000-a7ed-4a011a0375c2','pass','2026-12-30 07:53:05.405'),('01a2c5f0-411d-7000-8c1b-7eccba65de6d','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-cba1-7000-852b-d04d7678015f','pass','2026-12-30 07:53:06.596'),('01a2c5f0-467c-7000-91bc-0d6d8734fe04','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-ca0a-7000-9029-d2ae8d074dfe','pass','2026-12-30 07:53:07.972'),('01a2c5f0-4b77-7000-9265-4e49cdd19fff','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-cccf-7000-ae2c-238dc1e28eee','pass','2026-12-30 07:53:09.246'),('01a2c5f0-4ea4-7000-a4f6-014345d14358','01a2c1c9-c872-7000-9451-3047a3b2f4b0','01a2c1c9-cb42-7000-8fce-13d514d3570e','pass','2026-12-30 07:53:10.059');
/*!40000 ALTER TABLE `swipes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_consents`
--

DROP TABLE IF EXISTS `user_consents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `user_consents` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `consent_type` enum('terms','privacy','age_18') NOT NULL,
  `policy_version` varchar(20) NOT NULL,
  `accepted_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ix_consent_user` (`user_id`),
  CONSTRAINT `fk_consent_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_consents`
--

LOCK TABLES `user_consents` WRITE;
/*!40000 ALTER TABLE `user_consents` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_consents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `email_enc` text NOT NULL,
  `email_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `company_domain_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `account_status` enum('active','suspended') NOT NULL DEFAULT 'active',
  `plan` enum('free','basic','medium','pro') NOT NULL DEFAULT 'free',
  `plan_until` datetime(3) DEFAULT NULL COMMENT 'NULL = no end date',
  `is_demo` tinyint(1) NOT NULL DEFAULT 0,
  `email_verified_at` datetime(3) NOT NULL,
  `last_active_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `swipe_count` smallint(5) unsigned NOT NULL DEFAULT 0,
  `swipe_batch_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_email` (`email_bidx`),
  KEY `ix_user_domain` (`company_domain_id`),
  CONSTRAINT `fk_user_domain` FOREIGN KEY (`company_domain_id`) REFERENCES `company_domains` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES ('01a2c1c9-c872-7000-9451-3047a3b2f4b0','k1.E9nW_SaZ4yBWnnct.UWeb_8zGyocVl_TL1uwvkw.65GEZORawl6t6Hm8uG0wYOspFnYv','68603e92d624f3814b33d7bf697a29b7a7340abd4c2e618a690dc1388651db67','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84b-7000-afd1-e9158aaeb302','active','free',NULL,1,'2026-12-29 12:32:36.566','2026-12-30 12:16:13.353','2026-12-29 12:32:36.566',0,NULL),('01a2c1c9-c8e0-7000-a868-f06c7574ba43','k1.ExrSqnuhUN-HWhOq.aThonuLlgp-AkQkTY4CahA.2UFy157ute6EKJeeCXv8FlZQ-D8','ad742d86ac912235d742d79ffa3dca89f529b58ad9d90ccf02b3bba1a2be2864','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84e-7000-9333-2bf24c6903e6','active','free',NULL,1,'2026-12-29 12:32:36.671','2026-12-30 13:01:50.996','2026-12-29 12:32:36.671',0,NULL),('01a2c1c9-c943-7000-89c7-ce7f4b50b960','k1.stTZJ9CatICHK2mR.036M-cgtcPSeqLg5ekVqyg.OLhks5cUnSfV8VGYZ76U11VI4FsowxA','0d1316dc6dd6e4aa6210251063d67c6f853562f9e59d6ba3e5852ae25375a448','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c852-7000-b0b4-e461626f1721','active','free',NULL,1,'2026-12-29 12:32:36.774',NULL,'2026-12-29 12:32:36.774',0,NULL),('01a2c1c9-c9a7-7000-9a94-f3b8a4a35a81','k1.LEKB8LiOFxjX0fG-.6JehtU1s00cAeBqNlg8Z9A.542f_zdB-VvYfjgf8jc58Tuz4YSU','9433ca82ab4d9534ca160a03bd28da2b2075f5395eb2f6ffe70b2e14d0ee8df2','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84b-7000-afd1-e9158aaeb302','active','free',NULL,1,'2026-12-29 12:32:36.869',NULL,'2026-12-29 12:32:36.869',0,NULL),('01a2c1c9-ca0a-7000-9029-d2ae8d074dfe','k1.FiJPF2tiR0G732B6.CIaRAaAncsTm1TTCxKs4ew.RuqVpyEOotvH4Gl8bd-pco_Pmgi7aSo','1af15b4f16b41cb1ca32ee9a846fa1183360a31fc2475c2fc327fdd57ed1ce31','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84e-7000-9333-2bf24c6903e6','active','free',NULL,1,'2026-12-29 12:32:36.977',NULL,'2026-12-29 12:32:36.977',0,NULL),('01a2c1c9-ca73-7000-b599-91e03daaf3e2','k1.94_jEmDVDSqw0oJZ.RQbU3PXnd3HkRenpaa_wBQ.-dHVGBd1O8alKHGkwspfaqmw8k6v2g','9be8bb1026411139b9e41b9e87c0430f4377057daf4eaeb94e77758c86efac06','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c852-7000-b0b4-e461626f1721','active','free',NULL,1,'2026-12-29 12:32:37.088','2026-12-30 10:09:29.655','2026-12-29 12:32:37.088',0,NULL),('01a2c1c9-cae4-7000-be1d-eab03af636cf','k1.uILIJ70749dBbeR4.wTiI9mmletfG2m9fmkdfug.MeNIhHqQ_yLR2BFaz9T2PgNCqX8OpA','02d854079e71a60af2e6c71ebcff02415e637a903994002afd52ecab29166766','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84b-7000-afd1-e9158aaeb302','active','free',NULL,1,'2026-12-29 12:32:37.184',NULL,'2026-12-29 12:32:37.184',0,NULL),('01a2c1c9-cb42-7000-8fce-13d514d3570e','k1.PgPGFx0obDqnzBVf.KhVcCNIJssbfkTJu5g0dhw.6yzAMZQQh2vQj3KZS1-z3f73Rps','225de46f909dbf67739e08f990ba26fcad818d185f7934f761121f0832b08ead','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84e-7000-9333-2bf24c6903e6','active','free',NULL,1,'2026-12-29 12:32:37.279',NULL,'2026-12-29 12:32:37.279',0,NULL),('01a2c1c9-cba1-7000-852b-d04d7678015f','k1.m3br9caIobCaJ_yK.OQtaZqMei4mzjZ386bFGpQ.VLdNaMjcMy7ycAXrdTX2Vq2c8M-y7rU','8d779baa5f399fd13ca2c9f98580a0b5b96441f645c2e366ead192953a8f3883','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c852-7000-b0b4-e461626f1721','active','free',NULL,1,'2026-12-29 12:32:37.384',NULL,'2026-12-29 12:32:37.384',0,NULL),('01a2c1c9-cc0a-7000-ac84-8db2643d14a3','k1.17MC1r5XPDEa8f1q.HC_vkrPGbSyDxaeiYgnQIQ.bo0SRrMDaRRAfMySWk2G7RfESp0c','5c032710bc783517f4cfcfa2e152c5e0b98764685acbb7f39bd6cb87243bc866','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84b-7000-afd1-e9158aaeb302','active','free',NULL,1,'2026-12-29 12:32:37.481',NULL,'2026-12-29 12:32:37.481',0,NULL),('01a2c1c9-cc69-7000-a7ed-4a011a0375c2','k1.nOPFq4qO4SLPcVOS.Ft6cycVyI36jSHBKSS0Idw.DkxnsbesqMhhAsmacaHVPRrecrIktA','9ff5f7a67d23535e7893f06d5409e4401418abf260a98b42fbd13c1e256d1bc1','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c84e-7000-9333-2bf24c6903e6','active','free',NULL,1,'2026-12-29 12:32:37.581',NULL,'2026-12-29 12:32:37.581',0,NULL),('01a2c1c9-cccf-7000-ae2c-238dc1e28eee','k1.gXIL4MNU5Vij6EVG.iyjozN9qSWqxwiKiX097IQ.CeUb1pGtiaCI-L4z-8w4RnnAC2dgioGH','1988ddde048e7ec2d653b9ac5a446a4570454b1f80083bf0b4715c06d7967546','$argon2id$v=19$m=19456,t=2,p=1$lVKoBMoSIsS/kXsvf6iWvg$kyhF6Yb719bYcY5UQtV7dRp4Vr/4dRITo+pdEcOdoLk','01a2c1c9-c852-7000-b0b4-e461626f1721','active','pro',NULL,1,'2026-12-29 12:32:37.688',NULL,'2026-12-29 12:32:37.688',0,NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: officecrush_db
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `admin_users`
--

DROP TABLE IF EXISTS `admin_users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `admin_users` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `email_enc` text NOT NULL,
  `email_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('moderator','admin','super_admin') NOT NULL,
  `totp_secret_enc` text DEFAULT NULL,
  `totp_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `totp_last_step` bigint(20) NOT NULL DEFAULT 0,
  `status` enum('active','disabled') NOT NULL DEFAULT 'active',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_email` (`email_bidx`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `admin_sessions`
--

DROP TABLE IF EXISTS `admin_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `admin_sessions` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `mfa_passed` tinyint(1) NOT NULL DEFAULT 0,
  `expires_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_token` (`token_hash`),
  KEY `ix_admin_session` (`admin_id`),
  CONSTRAINT `fk_admin_session` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_sessions`
--

DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `user_sessions` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `device_enc` text DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `last_seen_at` datetime(3) NOT NULL,
  `expires_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_session_token` (`token_hash`),
  KEY `ix_session_user` (`user_id`),
  KEY `ix_session_expiry` (`expires_at`),
  CONSTRAINT `fk_session_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `email_verifications`
--

DROP TABLE IF EXISTS `email_verifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `email_verifications` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `purpose` enum('signup','reset','email_change') NOT NULL,
  `email_enc` text NOT NULL,
  `email_bidx` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `name_enc` text DEFAULT NULL,
  `user_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `code_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `attempts` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `ticket_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `verified_at` datetime(3) DEFAULT NULL,
  `consumed_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `expires_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ev_ticket` (`ticket_hash`),
  KEY `ix_ev_lookup` (`email_bidx`,`purpose`,`created_at`),
  KEY `ix_ev_expiry` (`expires_at`),
  KEY `fk_ev_user` (`user_id`),
  CONSTRAINT `fk_ev_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `audit_logs` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `entity_type` varchar(40) NOT NULL,
  `entity_id` char(36) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `details` varchar(1000) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ix_audit_time` (`created_at`),
  KEY `ix_audit_admin` (`admin_id`),
  CONSTRAINT `fk_audit_admin` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
