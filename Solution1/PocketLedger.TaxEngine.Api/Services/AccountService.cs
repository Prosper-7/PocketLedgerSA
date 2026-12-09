using System.Data;
using Dapper;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using PocketLedger.TaxEngine.Api.Data;
using PocketLedger.TaxEngine.Api.Models;

namespace PocketLedger.TaxEngine.Api.Services
{
    /// <summary>
    /// Sign-up, sign-in, and the personal / business profile rules:
    ///   - a new user picks a personal or a business account;
    ///   - every business account gets a unique business code;
    ///   - a personal account only gets into a business by entering that code
    ///     AND being approved by the business owner.
    /// </summary>
    public class AccountService
    {
        private const int MaxCodeAttempts = 5;
        private const int MinPasswordLength = 8;

        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _hasher;
        private readonly TokenService _tokens;

        public AccountService(AppDbContext context, IPasswordHasher<User> hasher, TokenService tokens)
        {
            _context = context;
            _hasher = hasher;
            _tokens = tokens;
        }

        // ── Sign-up ──────────────────────────────────────────

        public async Task<ServiceResult<AuthResponse>> RegisterAsync(RegisterRequest request)
        {
            var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
            var fullName = (request.FullName ?? string.Empty).Trim();
            var accountType = (request.AccountType ?? string.Empty).Trim().ToLowerInvariant();
            var businessName = request.BusinessName?.Trim();
            var password = request.Password ?? string.Empty;

            if (email.Length is 0 or > 255 || !email.Contains('@'))
                return ServiceResult<AuthResponse>.Fail(400, "A valid email address is required.");
            if (password.Length < MinPasswordLength)
                return ServiceResult<AuthResponse>.Fail(400, $"Password must be at least {MinPasswordLength} characters.");
            if (fullName.Length is 0 or > 255)
                return ServiceResult<AuthResponse>.Fail(400, "Your name is required.");
            if (accountType != "personal" && accountType != "business")
                return ServiceResult<AuthResponse>.Fail(400, "Account type must be 'personal' or 'business'.");
            if (accountType == "business" && (string.IsNullOrWhiteSpace(businessName) || businessName.Length > 255))
                return ServiceResult<AuthResponse>.Fail(400, "A business name is required for a business account.");

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var emailTaken = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(1) FROM users WHERE LOWER(email) = @Email",
                new { Email = email }, transaction);
            if (emailTaken > 0)
                return ServiceResult<AuthResponse>.Fail(409, "An account with that email already exists.");

            int userId;
            try
            {
                userId = await connection.ExecuteScalarAsync<int>(@"
                    INSERT INTO users (email, password_hash, full_name, account_type, created_at, updated_at)
                    VALUES (@Email, @PasswordHash, @FullName, @AccountType, SYSUTCDATETIME(), SYSUTCDATETIME());
                    SELECT CAST(SCOPE_IDENTITY() AS INT);",
                    new
                    {
                        Email = email,
                        PasswordHash = _hasher.HashPassword(new User { Email = email }, password),
                        FullName = fullName,
                        AccountType = accountType
                    }, transaction);
            }
            catch (SqlException ex) when (IsUniqueViolation(ex))
            {
                // Two sign-ups with the same email raced each other.
                return ServiceResult<AuthResponse>.Fail(409, "An account with that email already exists.");
            }

            var response = new AuthResponse
            {
                User = new UserSummary { UserId = userId, Email = email, FullName = fullName, AccountType = accountType }
            };

            if (accountType == "business")
            {
                var businessId = 0;
                string? code = null;

                // The UNIQUE constraint on business_code is what guarantees uniqueness;
                // on the (very unlikely) collision we simply draw a new code.
                for (var attempt = 0; attempt < MaxCodeAttempts && businessId == 0; attempt++)
                {
                    var candidate = BusinessCodeGenerator.Generate();
                    try
                    {
                        businessId = await connection.ExecuteScalarAsync<int>(@"
                            INSERT INTO business_profiles (owner_user_id, business_name, business_code)
                            VALUES (@UserId, @BusinessName, @Code);
                            SELECT CAST(SCOPE_IDENTITY() AS INT);",
                            new { UserId = userId, BusinessName = businessName, Code = candidate }, transaction);
                        code = candidate;
                    }
                    catch (SqlException ex) when (IsUniqueViolation(ex))
                    {
                        businessId = 0;
                    }
                }

                if (businessId == 0 || code is null)
                    return ServiceResult<AuthResponse>.Fail(500, "Could not generate a unique business code. Please try again.");

                response.Businesses.Add(new BusinessSummary { BusinessId = businessId, BusinessName = businessName!, Role = "owner" });
                response.NewBusinessCode = code;
            }

            transaction.Commit();
            response.Token = _tokens.Create(userId, email, accountType);
            return ServiceResult<AuthResponse>.Success(response, 201);
        }

        // ── Sign-in ──────────────────────────────────────────

        public async Task<ServiceResult<AuthResponse>> LoginAsync(LoginRequest request)
        {
            const string invalid = "Incorrect email or password.";
            var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();

            using var connection = _context.CreateConnection();

            var row = await connection.QueryFirstOrDefaultAsync<LoginRow>(@"
                SELECT user_id AS UserId, email AS Email, password_hash AS PasswordHash,
                       full_name AS FullName, account_type AS AccountType
                FROM users
                WHERE LOWER(email) = @Email AND deleted_at IS NULL",
                new { Email = email });

            if (row is null || !PasswordMatches(row, request.Password ?? string.Empty))
                return ServiceResult<AuthResponse>.Fail(401, invalid);

            var profiles = await LoadBusinessesAsync(connection, row.UserId);

            return ServiceResult<AuthResponse>.Success(new AuthResponse
            {
                Token = _tokens.Create(row.UserId, row.Email, row.AccountType),
                User = new UserSummary { UserId = row.UserId, Email = row.Email, FullName = row.FullName, AccountType = row.AccountType },
                Businesses = profiles
            });
        }

        private bool PasswordMatches(LoginRow row, string password)
        {
            try
            {
                var result = _hasher.VerifyHashedPassword(
                    new User { UserId = row.UserId, Email = row.Email }, row.PasswordHash, password);
                return result != PasswordVerificationResult.Failed;
            }
            catch (FormatException)
            {
                // A hash that was not produced by this hasher (for example a seed row) cannot match.
                return false;
            }
        }

        // ── Profiles ─────────────────────────────────────────

        /// <summary>What the profile picker shows: who I am, which businesses I can use, and what I'm waiting on.</summary>
        public async Task<ServiceResult<ProfilesResponse>> GetProfilesAsync(int userId)
        {
            using var connection = _context.CreateConnection();

            var user = await connection.QueryFirstOrDefaultAsync<UserSummary>(@"
                SELECT user_id AS UserId, email AS Email, full_name AS FullName, account_type AS AccountType
                FROM users WHERE user_id = @UserId AND deleted_at IS NULL",
                new { UserId = userId });
            if (user is null)
                return ServiceResult<ProfilesResponse>.Fail(404, "Account not found.");

            var pending = await connection.QueryAsync<string>(@"
                SELECT b.business_name
                FROM business_members m
                JOIN business_profiles b ON b.business_id = m.business_id
                WHERE m.user_id = @UserId AND m.status = 'pending'
                ORDER BY m.requested_at",
                new { UserId = userId });

            return ServiceResult<ProfilesResponse>.Success(new ProfilesResponse
            {
                User = user,
                Businesses = await LoadBusinessesAsync(connection, userId),
                PendingRequests = pending.ToList()
            });
        }

        // ── Joining a business ───────────────────────────────

        public async Task<ServiceResult<JoinBusinessResult>> JoinBusinessAsync(int userId, string? rawCode)
        {
            var code = BusinessCodeGenerator.Normalize(rawCode);
            if (code is null)
                return ServiceResult<JoinBusinessResult>.Fail(400, "That doesn't look like a business code. It should look like PLB-ABCD-1234.");

            using var connection = _context.CreateConnection();

            var accountType = await connection.ExecuteScalarAsync<string?>(
                "SELECT account_type FROM users WHERE user_id = @UserId AND deleted_at IS NULL",
                new { UserId = userId });
            if (accountType != "personal")
                return ServiceResult<JoinBusinessResult>.Fail(403, "Only personal accounts can join a business.");

            var business = await connection.QueryFirstOrDefaultAsync<BusinessRow>(
                "SELECT business_id AS BusinessId, business_name AS BusinessName FROM business_profiles WHERE business_code = @Code",
                new { Code = code });
            if (business is null)
                return ServiceResult<JoinBusinessResult>.Fail(404, "No business matches that code.");

            var existing = await connection.ExecuteScalarAsync<string?>(
                "SELECT status FROM business_members WHERE business_id = @BusinessId AND user_id = @UserId",
                new { business.BusinessId, UserId = userId });

            switch (existing)
            {
                case "approved":
                    return ServiceResult<JoinBusinessResult>.Fail(409, "You already have access to this business.");
                case "pending":
                    return ServiceResult<JoinBusinessResult>.Fail(409, "Your request is already waiting for the owner's approval.");
                case "revoked":
                    return ServiceResult<JoinBusinessResult>.Fail(403, "Your access to this business was removed. Ask the owner to approve you again.");
            }

            try
            {
                await connection.ExecuteAsync(
                    "INSERT INTO business_members (business_id, user_id, status) VALUES (@BusinessId, @UserId, 'pending')",
                    new { business.BusinessId, UserId = userId });
            }
            catch (SqlException ex) when (IsUniqueViolation(ex))
            {
                return ServiceResult<JoinBusinessResult>.Fail(409, "Your request is already waiting for the owner's approval.");
            }

            return ServiceResult<JoinBusinessResult>.Success(
                new JoinBusinessResult { BusinessName = business.BusinessName, Status = "pending" }, 202);
        }

        // ── Business access ──────────────────────────────────

        /// <summary>
        /// "owner", "member" (approved), or null when the user has no access.
        /// Every business-scoped endpoint should go through this before touching business data.
        /// </summary>
        public async Task<string?> GetBusinessRoleAsync(int userId, int businessId)
        {
            using var connection = _context.CreateConnection();
            return await GetRoleAsync(connection, userId, businessId);
        }

        public async Task<ServiceResult<BusinessDetails>> GetBusinessAsync(int userId, int businessId)
        {
            using var connection = _context.CreateConnection();

            var role = await GetRoleAsync(connection, userId, businessId);
            if (role is null)
                return ServiceResult<BusinessDetails>.Fail(404, "Business not found.");

            var details = await connection.QueryFirstOrDefaultAsync<BusinessDetails>(@"
                SELECT business_id AS BusinessId, business_name AS BusinessName, business_code AS BusinessCode
                FROM business_profiles WHERE business_id = @BusinessId",
                new { BusinessId = businessId });
            if (details is null)
                return ServiceResult<BusinessDetails>.Fail(404, "Business not found.");

            details.Role = role;
            if (role != "owner")
                details.BusinessCode = null; // members never see the code

            return ServiceResult<BusinessDetails>.Success(details);
        }

        public async Task<ServiceResult<List<MemberRow>>> GetMembersAsync(int ownerUserId, int businessId)
        {
            using var connection = _context.CreateConnection();

            var denied = await RequireOwnerAsync<List<MemberRow>>(connection, ownerUserId, businessId);
            if (denied is not null) return denied;

            var members = await connection.QueryAsync<MemberRow>(@"
                SELECT u.user_id AS UserId, u.full_name AS FullName, u.email AS Email,
                       m.status AS Status, m.requested_at AS RequestedAt
                FROM business_members m
                JOIN users u ON u.user_id = m.user_id
                WHERE m.business_id = @BusinessId
                ORDER BY CASE m.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                         m.requested_at DESC",
                new { BusinessId = businessId });

            return ServiceResult<List<MemberRow>>.Success(members.ToList());
        }

        public async Task<ServiceResult<bool>> DecideMemberAsync(int ownerUserId, int businessId, int memberUserId, string? status)
        {
            var newStatus = (status ?? string.Empty).Trim().ToLowerInvariant();
            if (newStatus != "approved" && newStatus != "revoked")
                return ServiceResult<bool>.Fail(400, "Status must be 'approved' or 'revoked'.");

            using var connection = _context.CreateConnection();

            var denied = await RequireOwnerAsync<bool>(connection, ownerUserId, businessId);
            if (denied is not null) return denied;

            var changed = await connection.ExecuteAsync(@"
                UPDATE business_members
                SET status = @Status, decided_at = SYSUTCDATETIME()
                WHERE business_id = @BusinessId AND user_id = @UserId",
                new { Status = newStatus, BusinessId = businessId, UserId = memberUserId });

            return changed == 0
                ? ServiceResult<bool>.Fail(404, "That person has not requested access to this business.")
                : ServiceResult<bool>.Success(true);
        }

        // ── Helpers ──────────────────────────────────────────

        private static async Task<string?> GetRoleAsync(IDbConnection connection, int userId, int businessId)
        {
            return await connection.QueryFirstOrDefaultAsync<string>(@"
                SELECT 'owner' FROM business_profiles
                WHERE business_id = @BusinessId AND owner_user_id = @UserId
                UNION ALL
                SELECT 'member' FROM business_members
                WHERE business_id = @BusinessId AND user_id = @UserId AND status = 'approved'",
                new { BusinessId = businessId, UserId = userId });
        }

        /// <summary>Null when the user owns the business; otherwise the failure to return.</summary>
        private static async Task<ServiceResult<T>?> RequireOwnerAsync<T>(IDbConnection connection, int userId, int businessId)
        {
            var role = await GetRoleAsync(connection, userId, businessId);
            if (role is null) return ServiceResult<T>.Fail(404, "Business not found.");
            if (role != "owner") return ServiceResult<T>.Fail(403, "Only the business owner can do this.");
            return null;
        }

        /// <summary>Businesses a user owns (business account) or has been approved into (personal account).</summary>
        private static async Task<List<BusinessSummary>> LoadBusinessesAsync(IDbConnection connection, int userId)
        {
            var rows = await connection.QueryAsync<BusinessSummary>(@"
                SELECT b.business_id AS BusinessId, b.business_name AS BusinessName, 'owner' AS Role
                FROM business_profiles b
                WHERE b.owner_user_id = @UserId
                UNION ALL
                SELECT b.business_id, b.business_name, 'member'
                FROM business_members m
                JOIN business_profiles b ON b.business_id = m.business_id
                WHERE m.user_id = @UserId AND m.status = 'approved'",
                new { UserId = userId });

            return rows.ToList();
        }

        private static bool IsUniqueViolation(SqlException ex) => ex.Number is 2601 or 2627;

        private class LoginRow
        {
            public int UserId { get; set; }
            public string Email { get; set; } = string.Empty;
            public string PasswordHash { get; set; } = string.Empty;
            public string? FullName { get; set; }
            public string AccountType { get; set; } = "personal";
        }

        private class BusinessRow
        {
            public int BusinessId { get; set; }
            public string BusinessName { get; set; } = string.Empty;
        }
    }
}
