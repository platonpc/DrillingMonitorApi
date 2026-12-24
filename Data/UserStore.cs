using DrillingMonitorApi.Models;

namespace DrillingMonitorApi.Data;

// Пользователи для учебного JWT-входа хранятся в коде (не в БД).
public static class UserStore
{
    public static List<User> Users { get; } = new()
    {
        new User { Login = "user", Password = "user", Role = "user" },
        new User { Login = "admin", Password = "admin", Role = "admin" }
    };
}
