using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using DrillingMonitorApi.Models;
using Microsoft.IdentityModel.Tokens;

namespace DrillingMonitorApi.Auth;

public static class AuthOptions
{
    public const string Issuer = "DrillingMonitorApi";
    public const string Audience = "DrillingMonitorClient";

    // Перенести в переменные окружения
    private const string Key = "drilling-monitor-super-secret-key-at-least-32-bytes!";

    public const int LifetimeMinutes = 60;

    public static SymmetricSecurityKey SigningKey =>
        new(Encoding.UTF8.GetBytes(Key));

    public static string GenerateToken(User user)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Name, user.Login),
            new(ClaimTypes.Role, user.Role)
        };

        var token = new JwtSecurityToken(
            issuer: Issuer,
            audience: Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(LifetimeMinutes),
            signingCredentials: new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256));

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
