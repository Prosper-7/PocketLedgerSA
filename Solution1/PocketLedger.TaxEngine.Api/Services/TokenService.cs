using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace PocketLedger.TaxEngine.Api.Services
{
    /// <summary>JWT settings read from configuration. The key is never stored in appsettings.json.</summary>
    public record JwtSettings(string Key, string Issuer, string Audience, int ExpiryMinutes)
    {
        public static JwtSettings From(IConfiguration configuration)
        {
            var key = configuration["Jwt:Key"];
            if (string.IsNullOrWhiteSpace(key) || key.Length < 32)
            {
                throw new InvalidOperationException(
                    "Configuration value 'Jwt:Key' is missing or shorter than 32 characters. " +
                    "Set it with user-secrets in development (dotnet user-secrets set \"Jwt:Key\" \"<long random string>\") " +
                    "or the Jwt__Key environment variable in AWS.");
            }

            return new JwtSettings(
                key,
                configuration["Jwt:Issuer"] ?? "PocketLedgerSA",
                configuration["Jwt:Audience"] ?? "PocketLedgerSA.App",
                int.TryParse(configuration["Jwt:ExpiryMinutes"], out var minutes) && minutes > 0 ? minutes : 480);
        }
    }

    public class TokenService
    {
        private readonly JwtSettings _settings;
        private readonly SigningCredentials _credentials;

        public TokenService(IConfiguration configuration)
        {
            _settings = JwtSettings.From(configuration);
            _credentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Key)),
                SecurityAlgorithms.HmacSha256);
        }

        public string Create(int userId, string email, string accountType)
        {
            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, email),
                new Claim("account_type", accountType),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: _settings.Issuer,
                audience: _settings.Audience,
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(_settings.ExpiryMinutes),
                signingCredentials: _credentials);

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}
