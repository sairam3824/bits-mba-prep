-- BITS MBA Prep portal -- MySQL 8 schema.
-- The app also creates these on start-up (app/db.py ensure_schema), so running
-- this by hand is optional; it is here for the database administrator.

CREATE TABLE IF NOT EXISTS company (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(191) NOT NULL UNIQUE,
  sector      VARCHAR(191) NOT NULL DEFAULT 'General',
  logo        VARCHAR(1024) NULL,
  description TEXT NULL,
  roles       JSON NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS question (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  company_id     INT NOT NULL,
  question       TEXT NOT NULL,
  question_hash  CHAR(64) NOT NULL,              -- SHA-256 of the text, for the unique key
  topic          VARCHAR(64) NOT NULL DEFAULT 'General',
  difficulty     VARCHAR(16) NOT NULL DEFAULT 'Medium',
  ideal_approach TEXT NULL,
  asked_at_bits  TINYINT(1) NOT NULL DEFAULT 0,
  role           VARCHAR(191) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_q_company FOREIGN KEY (company_id) REFERENCES company(id) ON DELETE CASCADE,
  UNIQUE KEY uq_question (company_id, question_hash),
  INDEX ix_q_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS resource (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(512) NOT NULL,
  url         VARCHAR(2048) NOT NULL,
  description TEXT NULL,
  category    VARCHAR(64) NOT NULL DEFAULT 'General',
  source      VARCHAR(191) NULL,
  duration    VARCHAR(64) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS recommendation (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  faculty_name      VARCHAR(191) NOT NULL,
  title             VARCHAR(512) NOT NULL,
  url               VARCHAR(2048) NULL,
  description       TEXT NULL,
  subject           VARCHAR(128) NULL,
  goal              TEXT NULL,
  expected_learning TEXT NULL,
  remarks           TEXT NULL,
  time_to_complete  VARCHAR(64) NULL,
  created_by        INT NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_user (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  email           VARCHAR(191) NOT NULL UNIQUE,
  full_name       VARCHAR(191) NULL,
  role            VARCHAR(16) NOT NULL DEFAULT 'student',   -- admin | faculty | contributor | student
  auth_provider   VARCHAR(16) NOT NULL DEFAULT 'local',
  password_hash   VARCHAR(255) NULL,                        -- scrypt, never the password
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until    DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at   DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interview_experience (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  company_id         VARCHAR(64) NULL,
  company_name       VARCHAR(191) NOT NULL,
  student_name       VARCHAR(191) NOT NULL DEFAULT 'Anonymous',
  role               VARCHAR(191) NULL,
  term               VARCHAR(64) NULL,
  difficulty         VARCHAR(16) NULL,
  outcome            VARCHAR(32) NOT NULL DEFAULT 'Unknown',
  overall_experience TEXT NULL,
  rounds_snapshot    JSON NULL,
  status             VARCHAR(16) NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  rejection_reason   TEXT NULL,
  contributor_id     INT NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_x_user FOREIGN KEY (contributor_id) REFERENCES app_user(id) ON DELETE SET NULL,
  INDEX ix_x_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_session (
  token_hash   CHAR(64) NOT NULL PRIMARY KEY,
  user_id      INT NOT NULL,
  created_at   DATETIME NOT NULL,
  last_seen_at DATETIME NOT NULL,
  expires_at   DATETIME NOT NULL,
  ip           VARCHAR(64) NULL,
  user_agent   VARCHAR(255) NULL,
  CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE,
  INDEX ix_sess_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS audit_log (
  id       BIGINT AUTO_INCREMENT PRIMARY KEY,
  at       DATETIME NOT NULL,
  user_id  INT NULL,
  email    VARCHAR(191) NOT NULL,
  event    VARCHAR(32) NOT NULL,
  detail   VARCHAR(500) NULL,
  ip       VARCHAR(64) NULL,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE SET NULL,
  INDEX ix_audit_at (at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
