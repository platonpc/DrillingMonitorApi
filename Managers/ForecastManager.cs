using DrillingMonitorApi.Data;
using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Managers;

public class ForecastManager
{
    private readonly AppDbContext _db;

    public ForecastManager(AppDbContext db)
    {
        _db = db;
    }

    public async Task<List<Forecast>> GetAllAsync(int? wellId = null, string? model = null, double? from = null, double? to = null)
    {
        var query = _db.Forecasts.AsNoTracking();
        if (wellId.HasValue)
            query = query.Where(f => f.WellId == wellId.Value);
        if (!string.IsNullOrWhiteSpace(model))
            query = query.Where(f => f.ModelName == model);
        if (from.HasValue)
            query = query.Where(f => f.Depth >= from.Value);
        if (to.HasValue)
            query = query.Where(f => f.Depth <= to.Value);

        return await query.OrderBy(f => f.ModelName).ThenBy(f => f.Depth).ToListAsync();
    }

    public Task<List<string>> GetModelsAsync() =>
        _db.Forecasts.AsNoTracking()
            .Select(f => f.ModelName)
            .Distinct()
            .OrderBy(name => name)
            .ToListAsync();

    public Task<Forecast?> GetByIdAsync(int id) =>
        _db.Forecasts.AsNoTracking().FirstOrDefaultAsync(f => f.Id == id);

    public async Task<OperationResult<Forecast>> CreateAsync(Forecast forecast)
    {
        var errors = forecast.Validate();
        if (errors.Count > 0)
            return OperationResult<Forecast>.BadRequest(errors);

        if (!await _db.Wells.AnyAsync(w => w.Id == forecast.WellId))
            return OperationResult<Forecast>.BadRequest($"Скважина с Id = {forecast.WellId} не найдена");

        var existingModels = await _db.Forecasts.AsNoTracking()
            .Where(f => f.WellId == forecast.WellId && f.Depth == forecast.Depth)
            .Select(f => f.ModelName)
            .ToListAsync();
        if (existingModels.Any(name => string.Equals(name, forecast.ModelName, StringComparison.OrdinalIgnoreCase)))
            return OperationResult<Forecast>.Conflict($"Прогноз модели {forecast.ModelName} на глубине {forecast.Depth} м уже существует");

        forecast.Source = string.IsNullOrWhiteSpace(forecast.Source) ? "manual" : forecast.Source;
        _db.Forecasts.Add(forecast);
        await _db.SaveChangesAsync();
        return OperationResult<Forecast>.Ok(forecast);
    }

    public async Task<OperationResult> UpdateAsync(int id, Forecast updated)
    {
        var forecast = await _db.Forecasts.FirstOrDefaultAsync(f => f.Id == id);
        if (forecast == null)
            return OperationResult.NotFound();

        var errors = updated.Validate();
        if (errors.Count > 0)
            return OperationResult.BadRequest(errors);

        if (!await _db.Wells.AnyAsync(w => w.Id == updated.WellId))
            return OperationResult.BadRequest($"Скважина с Id = {updated.WellId} не найдена");

        var existingModels = await _db.Forecasts.AsNoTracking()
            .Where(f => f.Id != id && f.WellId == updated.WellId && f.Depth == updated.Depth)
            .Select(f => f.ModelName)
            .ToListAsync();
        if (existingModels.Any(name => string.Equals(name, updated.ModelName, StringComparison.OrdinalIgnoreCase)))
            return OperationResult.Conflict($"Прогноз модели {updated.ModelName} на глубине {updated.Depth} м уже существует");

        forecast.WellId = updated.WellId;
        forecast.Depth = updated.Depth;
        forecast.ModelName = updated.ModelName;
        forecast.PredictedTorque = updated.PredictedTorque;
        forecast.PredictedPressure = updated.PredictedPressure;
        if (!string.IsNullOrWhiteSpace(updated.Source))
            forecast.Source = updated.Source;
        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }

    public async Task<OperationResult> DeleteAsync(int id)
    {
        var forecast = await _db.Forecasts.FirstOrDefaultAsync(f => f.Id == id);
        if (forecast == null)
            return OperationResult.NotFound();

        _db.Forecasts.Remove(forecast);
        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }

    // Встроенный расчёт без внешних моделей: наивный прогноз на следующий метр.
    public async Task<OperationResult<(int Created, int Skipped)>> BuildNaiveAsync(int wellId, string model, bool replace)
    {
        if (!await _db.Wells.AnyAsync(w => w.Id == wellId))
            return OperationResult<(int, int)>.NotFound();

        if (!string.Equals(model, "Naive", StringComparison.OrdinalIgnoreCase))
            return OperationResult<(int, int)>.BadRequest(new[]
            {
                "Встроенный расчёт поддерживает только модель Naive (прогноз на следующий метр = факт на предыдущем). " +
                "Прогнозы Linear, Ridge, SVR, XGBoost, RandomForest и GradientBoosting загружаются импортом/сидом."
            });

        const string modelName = "Naive";
        var measurements = await _db.Measurements.AsNoTracking()
            .Where(m => m.WellId == wellId)
            .OrderBy(m => m.Depth)
            .ToListAsync();

        if (replace)
            await _db.Forecasts.Where(f => f.WellId == wellId && f.ModelName == modelName).ExecuteDeleteAsync();

        var existingDepths = replace
            ? new HashSet<double>()
            : (await _db.Forecasts.AsNoTracking()
                .Where(f => f.WellId == wellId && f.ModelName == modelName)
                .Select(f => f.Depth)
                .ToListAsync()).ToHashSet();

        int created = 0, skipped = 0;
        foreach (var m in measurements)
        {
            var targetDepth = m.Depth + 1;
            if (!replace && existingDepths.Contains(targetDepth))
            {
                skipped++;
                continue;
            }

            _db.Forecasts.Add(new Forecast
            {
                WellId = wellId,
                Depth = targetDepth,
                ModelName = modelName,
                PredictedTorque = m.TorqueKNm,
                PredictedPressure = m.PressureAtm,
                Source = "builtin"
            });
            created++;
        }

        await _db.SaveChangesAsync();
        return OperationResult<(int, int)>.Ok((created, skipped));
    }
}
