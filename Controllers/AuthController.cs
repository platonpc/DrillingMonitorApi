using System.Security.Claims;
using DrillingMonitorApi.Auth;
using DrillingMonitorApi.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DrillingMonitorApi.Controllers;

public record LoginRequest(string Login, string Password);

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    [HttpPost("login")]
    public IActionResult Login(LoginRequest request)
    {
        var user = UserStore.Users.FirstOrDefault(u =>
            u.Login == request.Login && u.Password == request.Password);
        if (user == null)
            return Unauthorized(new { message = "Неверный логин или пароль" });

        return Ok(new
        {
            token = AuthOptions.GenerateToken(user),
            login = user.Login,
            role = user.Role
        });
    }

    [HttpGet("me")]
    [Authorize]
    public IActionResult Me()
    {
        return Ok(new
        {
            login = User.Identity?.Name,
            role = User.FindFirst(ClaimTypes.Role)?.Value
        });
    }
}
