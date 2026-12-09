using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PocketLedger.TaxEngine.Api.Models;
using PocketLedger.TaxEngine.Api.Services;

namespace PocketLedger.TaxEngine.Api.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/business")]
    public class BusinessController : ControllerBase
    {
        private readonly AccountService _accounts;

        public BusinessController(AccountService accounts)
        {
            _accounts = accounts;
        }

        /// <summary>
        /// A personal account enters a business code to ask for access. The request stays
        /// pending until the business owner approves it.
        /// </summary>
        [HttpPost("join")]
        [EnableRateLimiting("code-redeem")]
        [ProducesResponseType(StatusCodes.Status202Accepted, Type = typeof(JoinBusinessResult))]
        public async Task<IActionResult> Join([FromBody] JoinBusinessRequest request)
        {
            return this.ToActionResult(await _accounts.JoinBusinessAsync(User.GetUserId(), request?.Code));
        }

        /// <summary>Business details for the owner or an approved member. Only the owner sees the code.</summary>
        [HttpGet("{businessId:int}")]
        [ProducesResponseType(StatusCodes.Status200OK, Type = typeof(BusinessDetails))]
        public async Task<IActionResult> Get(int businessId)
        {
            return this.ToActionResult(await _accounts.GetBusinessAsync(User.GetUserId(), businessId));
        }

        /// <summary>Everyone who has requested access, pending first. Owner only.</summary>
        [HttpGet("{businessId:int}/members")]
        [ProducesResponseType(StatusCodes.Status200OK, Type = typeof(List<MemberRow>))]
        public async Task<IActionResult> Members(int businessId)
        {
            return this.ToActionResult(await _accounts.GetMembersAsync(User.GetUserId(), businessId));
        }

        /// <summary>Approve a pending request, or revoke someone's access. Owner only.</summary>
        [HttpPut("{businessId:int}/members/{memberUserId:int}")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        public async Task<IActionResult> Decide(int businessId, int memberUserId, [FromBody] DecideMemberRequest request)
        {
            var result = await _accounts.DecideMemberAsync(User.GetUserId(), businessId, memberUserId, request?.Status);
            return result.Ok ? NoContent() : this.ToActionResult(result);
        }
    }
}
