using DrillingMonitorApi.Data;
using DrillingMonitorApi.Dtos;
using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Managers;

public class ReportManager
{
    private readonly AppDbContext _db;

    public ReportManager(AppDbContext db)
    {
        _db = db;
    }

    // Отчёт 1. Отклонения виртуального датчика по выбранной модели
    public async Task<List<AnomalyDto>> GetAnomaliesAsync(
        string model, double torqueThreshold, double pressureThreshold, int? wellId)
    {
        var forecastQuery = _db.Forecasts.AsNoTracking().Where(f => f.ModelName == model);
        if (wellId.HasValue)
            forecastQuery = forecastQuery.Where(f => f.WellId == wellId.Value);

        var forecasts = await forecastQuery.ToListAsync();
        if (forecasts.Count == 0)
            return new List<AnomalyDto>();

        var wellIds = forecasts.Select(f => f.WellId).Distinct().ToList();
        var measurements = await _db.Measurements.AsNoTracking()
            .Where(m => wellIds.Contains(m.WellId))
            .ToListAsync();
        var wells = await _db.Wells.AsNoTracking().ToListAsync();

        return forecasts
            .Join(measurements,
                f => (f.WellId, f.Depth),
                m => (m.WellId, m.Depth),
                (f, m) => new { Forecast = f, Measurement = m })
            .Where(x => x.Forecast.IsVirtualSensorAlarm(x.Measurement, torqueThreshold, pressureThreshold))
            .Join(wells,
                x => x.Measurement.WellId,
                w => w.Id,
                (x, w) => new AnomalyDto
                {
                    Well = w.Name,
                    Depth = x.Measurement.Depth,
                    Rock = x.Measurement.DominantRock,
                    Model = x.Forecast.ModelName,
                    TorqueFact = Math.Round(x.Measurement.TorqueKNm, 3),
                    TorqueForecast = Math.Round(x.Forecast.PredictedTorque, 3),
                    TorqueError = Math.Round(x.Forecast.TorqueError(x.Measurement), 3),
                    PressureFact = Math.Round(x.Measurement.PressureAtm, 3),
                    PressureForecast = Math.Round(x.Forecast.PredictedPressure, 3),
                    PressureError = Math.Round(x.Forecast.PressureError(x.Measurement), 3),
                    Status = x.Forecast.GetStatus(x.Measurement)
                })
            .OrderBy(x => x.Well)
            .ThenBy(x => x.Depth)
            .ToList();
    }

    // Отчёт 2. Сводка по скважине
    public async Task<WellSummaryDto?> GetWellSummaryAsync(int id, string model)
    {
        var well = await _db.Wells.AsNoTracking().FirstOrDefaultAsync(w => w.Id == id);
        if (well == null)
            return null;

        var measurements = await _db.Measurements.AsNoTracking()
            .Where(m => m.WellId == id)
            .OrderBy(m => m.Depth)
            .ToListAsync();
        var forecasts = await _db.Forecasts.AsNoTracking()
            .Where(f => f.WellId == id && f.ModelName == model)
            .ToListAsync();

        var joined = forecasts
            .Join(measurements, f => f.Depth, m => m.Depth, (f, m) => new { Forecast = f, Measurement = m })
            .ToList();
        var anomaliesCount = joined.Count(x => x.Forecast.IsVirtualSensorAlarm(x.Measurement));

        int ropDrops = 0, torqueDrops = 0, pressureJumps = 0;
        for (int i = 1; i < measurements.Count; i++)
        {
            var flags = measurements[i].GetRegimeFlags(measurements[i - 1]);
            if (flags.Contains("Провал механической скорости")) ropDrops++;
            if (flags.Contains("Провал момента")) torqueDrops++;
            if (flags.Contains("Скачок давления")) pressureJumps++;
        }

        return new WellSummaryDto
        {
            Name = well.Name,
            Field = well.Field,
            Cluster = well.Cluster,
            DepthFrom = well.DepthFrom,
            DepthTo = well.DepthTo,
            MeasurementCount = measurements.Count,
            AvgPressureAtm = measurements.Count > 0 ? Math.Round(measurements.Average(m => m.PressureAtm), 3) : 0,
            AvgTorqueKNm = measurements.Count > 0 ? Math.Round(measurements.Average(m => m.TorqueKNm), 3) : 0,
            AvgRopMh = measurements.Count > 0 ? Math.Round(measurements.Average(m => m.RopMh), 3) : 0,
            RegimeFlagRatePercent = Math.Round(well.GetRegimeFlagRate(measurements) * 100, 1),
            RegimeFlags = new RegimeFlagsDto
            {
                RopDrops = ropDrops,
                TorqueDrops = torqueDrops,
                PressureJumps = pressureJumps
            },
            ForecastModel = model,
            ForecastPoints = joined.Count,
            Anomalies = anomaliesCount,
            AnomalyRatePercent = joined.Count > 0 ? Math.Round(100.0 * anomaliesCount / joined.Count, 1) : 0.0,
            ByRock = measurements
                .GroupBy(m => m.DominantRock)
                .Select(g => new RockSummaryDto
                {
                    Rock = g.Key,
                    Count = g.Count(),
                    AvgRopMh = Math.Round(g.Average(m => m.RopMh), 3),
                    AvgTorqueKNm = Math.Round(g.Average(m => m.TorqueKNm), 3),
                    AvgPressureAtm = Math.Round(g.Average(m => m.PressureAtm), 3)
                })
                .OrderByDescending(g => g.Count)
                .ToList()
        };
    }

    // Отчёт 3. Качество моделей на интервале глубин (синтаксис запросов LINQ + GroupBy)
    public async Task<List<ModelQualityDto>> GetModelsQualityAsync(double depthFrom, double depthTo)
    {
        var rows = await (
            from f in _db.Forecasts.AsNoTracking()
            join m in _db.Measurements.AsNoTracking()
                on new { f.WellId, f.Depth } equals new { m.WellId, m.Depth }
            where m.Depth >= depthFrom && m.Depth <= depthTo
            select new { Forecast = f, Measurement = m }
        ).ToListAsync();
        if (rows.Count == 0)
            return new List<ModelQualityDto>();

        // Предыдущие метры нужны для R² приращения
        var measurements = await _db.Measurements.AsNoTracking()
            .Where(m => m.Depth >= depthFrom - 1 && m.Depth <= depthTo)
            .ToListAsync();
        var byWellDepth = measurements.ToDictionary(m => (m.WellId, m.Depth), m => m);

        return rows
            .GroupBy(x => x.Forecast.ModelName)
            .Select(g =>
            {
                var points = g.OrderBy(x => x.Measurement.Depth).ToList();

                var actualT = points.Select(x => x.Measurement.TorqueKNm).ToList();
                var predT = points.Select(x => x.Forecast.PredictedTorque).ToList();
                var actualP = points.Select(x => x.Measurement.PressureAtm).ToList();
                var predP = points.Select(x => x.Forecast.PredictedPressure).ToList();

                var actualTPrev = new List<double>();
                var predTPrev = new List<double>();
                var previousT = new List<double>();
                var actualPPrev = new List<double>();
                var predPPrev = new List<double>();
                var previousP = new List<double>();
                foreach (var x in points)
                {
                    if (!byWellDepth.TryGetValue((x.Measurement.WellId, x.Measurement.Depth - 1), out var prev))
                        continue;
                    actualTPrev.Add(x.Measurement.TorqueKNm);
                    predTPrev.Add(x.Forecast.PredictedTorque);
                    previousT.Add(prev.TorqueKNm);
                    actualPPrev.Add(x.Measurement.PressureAtm);
                    predPPrev.Add(x.Forecast.PredictedPressure);
                    previousP.Add(prev.PressureAtm);
                }

                return new ModelQualityDto
                {
                    Model = g.Key,
                    Points = points.Count,
                    Torque = new MetricSetDto
                    {
                        Mae = Math.Round(ForecastMetrics.Mae(actualT, predT), 3),
                        Rmse = Math.Round(ForecastMetrics.Rmse(actualT, predT), 3),
                        R2 = Math.Round(ForecastMetrics.R2(actualT, predT), 3),
                        DeltaR2 = Math.Round(ForecastMetrics.DeltaR2(actualTPrev, predTPrev, previousT), 3)
                    },
                    Pressure = new MetricSetDto
                    {
                        Mae = Math.Round(ForecastMetrics.Mae(actualP, predP), 3),
                        Rmse = Math.Round(ForecastMetrics.Rmse(actualP, predP), 3),
                        R2 = Math.Round(ForecastMetrics.R2(actualP, predP), 3),
                        DeltaR2 = Math.Round(ForecastMetrics.DeltaR2(actualPPrev, predPPrev, previousP), 3)
                    }
                };
            })
            .OrderByDescending(x => x.Torque.R2)
            .ToList();
    }
}
