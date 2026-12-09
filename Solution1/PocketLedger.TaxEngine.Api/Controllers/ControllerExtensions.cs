using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using PocketLedger.TaxEngine.Api.Services;

namespace PocketLedger.TaxEngine.Api.Controllers
{
    public static class ControllerExtensions
    {
        /// <summary>The signed-in user's id, taken from the validated JWT (never from the request body).</summary>
        public static int GetUserId(this ClaimsPrincipal principal)
        {
            var value = principal.FindFirstValue(JwtRegisteredClaimNames.Sub);
            return int.TryParse(value, out var id)
                ? id
                : throw new InvalidOperationException("Authenticated request has no valid 'sub' claim.");
        }

        /// <summary>Turns a ServiceResult into the matching HTTP response.</summary>
        public static IActionResult ToActionResult<T>(this ControllerBase controller, ServiceResult<T> result)
        {
            if (!result.Ok)
            {
                return controller.StatusCode(result.Status, new { message = result.Error });
            }

            return result.Status == StatusCodes.Status200OK
                ? controller.Ok(result.Value)
                : controller.StatusCode(result.Status, result.Value);
        }
    }
}
