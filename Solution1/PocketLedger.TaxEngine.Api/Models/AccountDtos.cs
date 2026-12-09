namespace PocketLedger.TaxEngine.Api.Models
{
    // ── Requests ─────────────────────────────────────────────

    /// <summary>
    /// AccountType is "personal" or "business". BusinessName is required
    /// when AccountType is "business" and ignored otherwise.
    /// </summary>
    public record RegisterRequest(
        string Email,
        string Password,
        string FullName,
        string AccountType,
        string? BusinessName
    );

    public record LoginRequest(string Email, string Password);

    public record JoinBusinessRequest(string Code);

    /// <summary>Status must be "approved" or "revoked".</summary>
    public record DecideMemberRequest(string Status);

    // ── Responses ────────────────────────────────────────────

    public class UserSummary
    {
        public int UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string? FullName { get; set; }
        public string AccountType { get; set; } = "personal";
    }

    /// <summary>A business the signed-in user can act inside. Role is "owner" or "member".</summary>
    public class BusinessSummary
    {
        public int BusinessId { get; set; }
        public string BusinessName { get; set; } = string.Empty;
        public string Role { get; set; } = "member";
    }

    public class AuthResponse
    {
        public string Token { get; set; } = string.Empty;
        public UserSummary User { get; set; } = new();
        public List<BusinessSummary> Businesses { get; set; } = new();

        /// <summary>Only set on the response to a business sign-up, so the app can show it once.</summary>
        public string? NewBusinessCode { get; set; }
    }

    public class ProfilesResponse
    {
        public UserSummary User { get; set; } = new();

        /// <summary>Businesses the user owns (business account) or has been approved into (personal account).</summary>
        public List<BusinessSummary> Businesses { get; set; } = new();

        /// <summary>Names of businesses a personal user has requested access to and is still waiting on.</summary>
        public List<string> PendingRequests { get; set; } = new();
    }

    public class BusinessDetails
    {
        public int BusinessId { get; set; }
        public string BusinessName { get; set; } = string.Empty;
        public string Role { get; set; } = "member";

        /// <summary>Only filled in for the owner. Members never see the code.</summary>
        public string? BusinessCode { get; set; }
    }

    public class JoinBusinessResult
    {
        public string BusinessName { get; set; } = string.Empty;
        public string Status { get; set; } = "pending";
    }

    public class MemberRow
    {
        public int UserId { get; set; }
        public string? FullName { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Status { get; set; } = "pending";
        public DateTime RequestedAt { get; set; }
    }
}
