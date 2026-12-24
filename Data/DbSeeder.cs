using System.Globalization;
using System.Text;
using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Data;

// Начальное наполнение базы: выполняется один раз, если таблицы пустые.
public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        if (!await db.Wells.AnyAsync())
        {
            db.Wells.Add(new Well
            {
                Id = 1,
                Name = "78929ГБ",
                Field = "Приобское",
                Cluster = "618",
                DepthFrom = 3438,
                DepthTo = 5411
            });
            await db.SaveChangesAsync();
        }

        if (!await db.Measurements.AnyAsync())
        {
            db.Measurements.AddRange(ReadMeasurements());
            await db.SaveChangesAsync();
        }

        if (!await db.Forecasts.AnyAsync())
        {
            db.Forecasts.AddRange(ReadForecasts());
            await db.SaveChangesAsync();
        }
    }

    private static string SeedPath(string fileName) =>
        Path.Combine(AppContext.BaseDirectory, "Seed", fileName);

    private static double D(string value) =>
        double.Parse(value, NumberStyles.Float, CultureInfo.InvariantCulture);

    private static double? ND(string value) =>
        string.IsNullOrWhiteSpace(value) ? null : D(value);

    private static List<Measurement> ReadMeasurements()
    {
        var path = SeedPath("measurements.csv");
        if (!File.Exists(path))
            throw new FileNotFoundException($"Не найден файл сида измерений: {path}");

        var lines = File.ReadAllLines(path, Encoding.UTF8);
        var result = new List<Measurement>(Math.Max(0, lines.Length - 1));
        for (int i = 1; i < lines.Length; i++)
        {
            if (string.IsNullOrWhiteSpace(lines[i])) continue;
            var p = lines[i].Split(',');
            result.Add(new Measurement
            {
                Id = int.Parse(p[0], CultureInfo.InvariantCulture),
                WellId = int.Parse(p[1], CultureInfo.InvariantCulture),
                Depth = D(p[2]),
                PressureAtm = D(p[3]),
                TorqueKNm = D(p[4]),
                RopMh = D(p[5]),
                Dmk = D(p[6]),
                MudDensityIn = D(p[7]),
                TempOut = D(p[8]),
                Methane = D(p[9]),
                Ethane = D(p[10]),
                ArgillitePct = ND(p[11]),
                SiltstonePct = ND(p[12]),
                SandstonePct = ND(p[13]),
                DominantRock = p[14]
            });
        }
        return result;
    }

    private static List<Forecast> ReadForecasts()
    {
        var path = SeedPath("forecasts.csv");
        if (!File.Exists(path))
            throw new FileNotFoundException($"Не найден файл сида прогнозов: {path}");

        var lines = File.ReadAllLines(path, Encoding.UTF8);
        var result = new List<Forecast>(Math.Max(0, lines.Length - 1));
        for (int i = 1; i < lines.Length; i++)
        {
            if (string.IsNullOrWhiteSpace(lines[i])) continue;
            var p = lines[i].Split(',');
            result.Add(new Forecast
            {
                Id = int.Parse(p[0], CultureInfo.InvariantCulture),
                WellId = int.Parse(p[1], CultureInfo.InvariantCulture),
                Depth = D(p[2]),
                ModelName = p[3],
                PredictedTorque = D(p[4]),
                PredictedPressure = D(p[5]),
                Source = p[6]
            });
        }
        return result;
    }
}
