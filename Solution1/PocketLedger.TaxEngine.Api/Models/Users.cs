namespace PocketLedger.TaxEngine.Api.Models
{
    public class User
    {
        public int UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string? FullName { get; set; }
        public string AccountType { get; set; } = "personal"; // "personal" or "business", chosen at sign-up
        public string? TaxNumber { get; set; } // SARS tax reference number
        public DateOnly? DateOfBirth { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
