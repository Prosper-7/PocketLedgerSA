using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PocketLedger.TaxEngine.Api.Models;
using PocketLedger.TaxEngine.Api.Services;

namespace PocketLedger.TaxEngine.Api.Controllers
{
    [ApiController]
    [Route("api/auth")]
    [EnableRateLimiting("auth")]
    public class AuthController : ControllerBase
    {
        private readonly AccountService _accounts;

        public AuthController(AccountService accounts)
        {
            _accounts = accounts;
        }

        /// <summary>
        /// Creates a personal or business account. A business sign-up also creates the
        /// business profile and returns its unique code once, in NewBusinessCode.
        /// </summary>
        [HttpPost("register")]
        [ProducesResponseType(StatusCodes.Status201Created, Type = typeof(AuthResponse))]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            return this.ToActionResult(await _accounts.RegisterAsync(request));
        }

        [HttpPost("login")]
        [ProducesResponseType(StatusCodes.Status200OK, Type = typeof(AuthResponse))]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            return this.ToActionResult(await _accounts.LoginAsync(request));
        }
    }
}
