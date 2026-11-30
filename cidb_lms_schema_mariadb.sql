-- cidb LMS database schema for MariaDB 10.4+ / MySQL 8 (phpMyAdmin, XAMPP)
-- Covers: registration and consent, logbooks and mentor sign-off,
-- vacancies and interest, project placements, university nominations,
-- PoE exports and the dashboard views.
--
-- How to run: phpMyAdmin > SQL tab > paste all > Go.
-- If the two triggers fail, type $$ in the "Delimiter" box under the editor and run again.

CREATE DATABASE IF NOT EXISTS cidb_lms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cidb_lms;

-- ---------- People and organisations ----------
CREATE TABLE users (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(30)  NULL,
  email       VARCHAR(255) NULL,
  full_name   VARCHAR(150) NULL,
  `role`      ENUM('learner','mentor','contractor','university','cidb_admin') NOT NULL,
  `status`    ENUM('invited','active','disabled') NOT NULL DEFAULT 'invited',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY users_phone_key (phone),
  UNIQUE KEY users_email_key (email),
  CONSTRAINT users_phone_or_email CHECK (phone IS NOT NULL OR email IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE organisations (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(200) NOT NULL,
  org_type  ENUM('contractor','university','professional_body') NOT NULL,
  province  VARCHAR(60) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Links contractor and university users to their organisation
CREATE TABLE org_members (
  user_id  BIGINT UNSIGNED NOT NULL,
  org_id   BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, org_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (org_id)  REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learner_profiles (
  user_id             BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  learner_type        ENUM('wil_student','learner','apprentice','candidate') NOT NULL,
  method              TINYINT UNSIGNED NULL,
  student_number      VARCHAR(40) NULL,
  eligibility_status  ENUM('pending','eligible','not_eligible') NOT NULL DEFAULT 'pending',
  province            VARCHAR(60) NULL,
  discipline          VARCHAR(100) NULL,
  registered_by       BIGINT UNSIGNED NULL,   -- practitioner who registered the learner
  CONSTRAINT learner_method_range CHECK (method IS NULL OR method BETWEEN 1 AND 4),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (registered_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE qualifications (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  title        VARCHAR(200) NOT NULL,
  `level`      VARCHAR(60) NULL,
  institution  VARCHAR(200) NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- "Share your data": one row per learner and named partner
CREATE TABLE consents (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id       BIGINT UNSIGNED NOT NULL,
  org_id        BIGINT UNSIGNED NOT NULL,
  granted       BOOLEAN NOT NULL,
  granted_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  withdrawn_at  DATETIME NULL,
  UNIQUE KEY consents_user_org (user_id, org_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (org_id)  REFERENCES organisations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Logbooks ----------
CREATE TABLE logbook_templates (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  owner_org_id  BIGINT UNSIGNED NOT NULL,        -- university or professional body
  name          VARCHAR(200) NOT NULL,
  version       INT NOT NULL DEFAULT 1,
  `fields`      JSON NOT NULL,                   -- extra fields the template requires, e.g. [] or a list
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (owner_org_id) REFERENCES organisations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE projects (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  contractor_id  BIGINT UNSIGNED NOT NULL,
  name           VARCHAR(200) NOT NULL,
  province       VARCHAR(60) NULL,
  build_ref      VARCHAR(100) NULL,              -- id in the external BUILD system
  FOREIGN KEY (contractor_id) REFERENCES organisations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE placements (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  learner_id  BIGINT UNSIGNED NOT NULL,
  project_id  BIGINT UNSIGNED NOT NULL,
  started_on  DATE NULL,
  ended_on    DATE NULL,
  CONSTRAINT placements_dates CHECK (ended_on IS NULL OR started_on IS NULL OR ended_on >= started_on),
  FOREIGN KEY (learner_id) REFERENCES users (id),
  FOREIGN KEY (project_id) REFERENCES projects (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learner_logbooks (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  learner_id    BIGINT UNSIGNED NOT NULL,
  template_id   BIGINT UNSIGNED NOT NULL,
  mentor_id     BIGINT UNSIGNED NULL,            -- must be a user with role 'mentor'
  placement_id  BIGINT UNSIGNED NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY learner_template (learner_id, template_id),
  FOREIGN KEY (learner_id)   REFERENCES users (id),
  FOREIGN KEY (template_id)  REFERENCES logbook_templates (id),
  FOREIGN KEY (mentor_id)    REFERENCES users (id),
  FOREIGN KEY (placement_id) REFERENCES placements (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE logbook_entries (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  logbook_id     BIGINT UNSIGNED NOT NULL,
  entry_date     DATE NOT NULL,
  activity       VARCHAR(255) NOT NULL,
  hours          DECIMAL(4,1) NOT NULL,
  notes          TEXT NULL,
  template_data  JSON NULL,                      -- answers to the template's extra fields
  `status`       ENUM('draft','pending','signed_off','rejected') NOT NULL DEFAULT 'draft',
  submitted_at   DATETIME NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT entry_hours_range CHECK (hours > 0 AND hours <= 24),
  KEY logbook_entries_logbook_status (logbook_id, `status`),
  FOREIGN KEY (logbook_id) REFERENCES learner_logbooks (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mentor decisions: append-only record of who decided what and when
CREATE TABLE entry_reviews (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  entry_id    BIGINT UNSIGNED NOT NULL,
  mentor_id   BIGINT UNSIGNED NOT NULL,
  decision    ENUM('accepted','rejected') NOT NULL,
  `comment`   TEXT NULL,
  decided_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT review_comment_on_reject CHECK (decision = 'accepted' OR CHAR_LENGTH(TRIM(COALESCE(`comment`, ''))) > 0),
  KEY entry_reviews_entry (entry_id, decided_at),
  FOREIGN KEY (entry_id)  REFERENCES logbook_entries (id) ON DELETE CASCADE,
  FOREIGN KEY (mentor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$

-- A new review sets the entry's status
CREATE TRIGGER entry_reviews_apply AFTER INSERT ON entry_reviews
FOR EACH ROW
BEGIN
  UPDATE logbook_entries
     SET `status` = IF(NEW.decision = 'accepted', 'signed_off', 'rejected')
   WHERE id = NEW.entry_id;
END$$

-- Reviews cannot be changed or deleted afterwards
CREATE TRIGGER entry_reviews_no_update BEFORE UPDATE ON entry_reviews
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'entry_reviews is append-only';
END$$

CREATE TRIGGER entry_reviews_no_delete BEFORE DELETE ON entry_reviews
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'entry_reviews is append-only';
END$$

DELIMITER ;

CREATE TABLE poe_exports (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  logbook_id      BIGINT UNSIGNED NOT NULL,
  `format`        ENUM('pdf','csv') NOT NULL,
  sent_to_org_id  BIGINT UNSIGNED NULL,          -- university or professional body
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (logbook_id)     REFERENCES learner_logbooks (id),
  FOREIGN KEY (sent_to_org_id) REFERENCES organisations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Vacancies ----------
CREATE TABLE vacancies (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  contractor_id  BIGINT UNSIGNED NOT NULL,
  project_id     BIGINT UNSIGNED NULL,
  title          VARCHAR(200) NOT NULL,
  discipline     VARCHAR(100) NULL,
  `level`        VARCHAR(60) NULL,
  province       VARCHAR(60) NULL,
  visibility     ENUM('matching','all') NOT NULL DEFAULT 'matching',
  `status`       ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_by     BIGINT UNSIGNED NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY vacancies_open (`status`, discipline, province),
  FOREIGN KEY (contractor_id) REFERENCES organisations (id),
  FOREIGN KEY (project_id)    REFERENCES projects (id),
  FOREIGN KEY (created_by)    REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vacancy_interest (
  vacancy_id  BIGINT UNSIGNED NOT NULL,
  learner_id  BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (vacancy_id, learner_id),
  FOREIGN KEY (vacancy_id) REFERENCES vacancies (id) ON DELETE CASCADE,
  FOREIGN KEY (learner_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- University nominations ----------
CREATE TABLE nominations (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  university_id   BIGINT UNSIGNED NOT NULL,
  template_id     BIGINT UNSIGNED NULL,
  student_number  VARCHAR(40) NOT NULL,
  learner_id      BIGINT UNSIGNED NULL,          -- set once the student registers
  `status`        ENUM('invited','registered') NOT NULL DEFAULT 'invited',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY nominations_student (university_id, student_number),
  FOREIGN KEY (university_id) REFERENCES organisations (id),
  FOREIGN KEY (template_id)   REFERENCES logbook_templates (id),
  FOREIGN KEY (learner_id)    REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Views ----------
-- University progress screen: join to a university's own nominations only
CREATE VIEW v_learner_progress AS
SELECT l.id AS logbook_id,
       l.learner_id,
       COUNT(e.id) AS entries_total,
       COALESCE(SUM(e.`status` = 'signed_off'), 0) AS entries_signed_off,
       COALESCE(SUM(e.hours), 0) AS hours_logged
  FROM learner_logbooks l
  LEFT JOIN logbook_entries e ON e.logbook_id = l.id AND e.`status` <> 'draft'
 GROUP BY l.id, l.learner_id;

-- Administrator dashboard headline numbers
CREATE VIEW v_dashboard AS
SELECT (SELECT COUNT(*) FROM users) AS registered_users,
       (SELECT COUNT(*) FROM placements) AS placements,
       (SELECT COUNT(*) FROM logbook_entries WHERE `status` = 'signed_off') AS entries_signed_off,
       (SELECT COUNT(DISTINCT project_id) FROM placements) AS projects_linked;

-- ---------- Access rules to enforce in your API ----------
-- learner     : own profile, logbooks, entries, consents and vacancy interest only
-- mentor      : logbooks where learner_logbooks.mentor_id = their user id
-- contractor  : own vacancies, interest on them, own projects; learner profiles only where consent exists
-- university  : learners found through their own nominations
-- cidb_admin  : all users and aggregate views
