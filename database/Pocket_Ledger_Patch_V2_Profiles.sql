-- ============================================================
--  PocketLedger SA — Patch V2: personal & business profiles
--  Run this AFTER Pocket_Ledger_Patch_V1.sql.
--  Safe to re-run: every step checks whether it already exists.
--
--  Model
--    users.account_type     'personal' (default) or 'business',
--                           chosen by the user at sign-up.
--    business_profiles      one row per business account, holding the
--                           unique business_code the owner shares.
--    business_members       personal accounts that entered a business
--                           code. They start 'pending' and only get
--                           access once the owner sets 'approved'.
-- ============================================================

USE Pocket_Ledger_SA;
GO

-- ------------------------------------------------------------
-- 1. users.account_type
--    Existing users become 'personal' through the default.
-- ------------------------------------------------------------
IF COL_LENGTH('users', 'account_type') IS NULL
BEGIN
    ALTER TABLE users
        ADD account_type NVARCHAR(10) NOT NULL
            CONSTRAINT df_users_account_type DEFAULT 'personal';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'chk_users_account_type')
BEGIN
    ALTER TABLE users
        ADD CONSTRAINT chk_users_account_type
            CHECK (account_type IN ('personal', 'business'));
END
GO

-- ------------------------------------------------------------
-- 2. business_profiles
--    business_code looks like PLB-7K4M-X9QD. The UNIQUE constraint
--    is the real guarantee of uniqueness; the API retries with a
--    fresh code if it ever collides.
-- ------------------------------------------------------------
IF OBJECT_ID('business_profiles', 'U') IS NULL
BEGIN
    CREATE TABLE business_profiles (
        business_id    INT IDENTITY(1,1) PRIMARY KEY,
        owner_user_id  INT           NOT NULL,
        business_name  NVARCHAR(255) NOT NULL,
        business_code  NVARCHAR(16)  NOT NULL,
        created_at     DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT fk_business_owner FOREIGN KEY (owner_user_id)
            REFERENCES users(user_id),
        CONSTRAINT uq_business_owner UNIQUE (owner_user_id),
        CONSTRAINT uq_business_code  UNIQUE (business_code)
    );
END
GO

-- ------------------------------------------------------------
-- 3. business_members
--    One row per (business, personal user). 'revoked' covers both
--    a rejected request and access removed later, and stops the
--    same person re-requesting until the owner approves them again.
-- ------------------------------------------------------------
IF OBJECT_ID('business_members', 'U') IS NULL
BEGIN
    CREATE TABLE business_members (
        business_id   INT          NOT NULL,
        user_id       INT          NOT NULL,
        status        NVARCHAR(10) NOT NULL DEFAULT 'pending',
        requested_at  DATETIME2    NOT NULL DEFAULT SYSUTCDATETIME(),
        decided_at    DATETIME2    NULL,
        CONSTRAINT pk_business_members PRIMARY KEY (business_id, user_id),
        CONSTRAINT fk_bm_business FOREIGN KEY (business_id)
            REFERENCES business_profiles(business_id) ON DELETE CASCADE,
        CONSTRAINT fk_bm_user FOREIGN KEY (user_id)
            REFERENCES users(user_id),
        CONSTRAINT chk_bm_status CHECK (status IN ('pending', 'approved', 'revoked'))
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_bm_user_status')
BEGIN
    CREATE NONCLUSTERED INDEX idx_bm_user_status
        ON business_members (user_id, status);
END
GO

PRINT 'Patch V2 (profiles) applied successfully.';
GO
