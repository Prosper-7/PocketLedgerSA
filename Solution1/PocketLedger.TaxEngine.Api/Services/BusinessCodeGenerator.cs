using System.Security.Cryptography;

namespace PocketLedger.TaxEngine.Api.Services
{
    /// <summary>
    /// Generates and normalises business codes of the form PLB-7K4M-X9QD.
    ///
    /// 8 random characters from a 32-character alphabet gives about 1.1 trillion
    /// possible codes. The alphabet leaves out 0/O and 1/I so a code read off a
    /// screen or a phone call is hard to mistype. Randomness comes from the
    /// cryptographic RNG, so codes cannot be predicted from earlier ones.
    /// </summary>
    public static class BusinessCodeGenerator
    {
        private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        private const string Prefix = "PLB";
        private const int BodyLength = 8;

        public static string Generate()
        {
            var body = new char[BodyLength];
            for (var i = 0; i < body.Length; i++)
            {
                // GetInt32 is unbiased, unlike "random byte % 32" style shortcuts.
                body[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
            }

            var text = new string(body);
            return $"{Prefix}-{text[..4]}-{text[4..]}";
        }

        /// <summary>
        /// Accepts what a person might type (lower case, spaces, missing dashes)
        /// and returns the canonical stored form, or null if it cannot be a code.
        /// </summary>
        public static string? Normalize(string? input)
        {
            if (string.IsNullOrWhiteSpace(input))
            {
                return null;
            }

            var cleaned = new string(input.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
            if (cleaned.Length != Prefix.Length + BodyLength || !cleaned.StartsWith(Prefix, StringComparison.Ordinal))
            {
                return null;
            }

            var body = cleaned[Prefix.Length..];
            if (body.Any(c => !Alphabet.Contains(c)))
            {
                return null;
            }

            return $"{Prefix}-{body[..4]}-{body[4..]}";
        }
    }
}
