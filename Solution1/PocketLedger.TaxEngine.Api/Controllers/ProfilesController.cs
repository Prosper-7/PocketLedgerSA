using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PocketLedger.TaxEngine.Api.Models;
using PocketLedger.TaxEngine.Api.Services;

namespace PocketLedger.TaxEngine.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/profiles")]
    public class ProfilesController : ControllerBase
    {
        private readonly AccountService _accounts;

        public ProfilesController(AccountService accounts)
        {
            _accounts = accounts;
        }

        /// <summary>
        /// The profiles the signed-in user can choose between: their own account plus
        /// any business they own or have been approved into.
        /// </summary>
        [HttpGet]
        [ProducesResponseType(StatusCodes.Status200OK, Type = typeof(ProfilesResponse))]
        public async Task<IActionResult> GetProfiles()
        {
            return this.ToActionResult(await _accounts.GetProfilesAsync(User.GetUserId()));
        }
    }
}
