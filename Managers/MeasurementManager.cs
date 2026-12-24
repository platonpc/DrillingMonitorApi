using DrillingMonitorApi.Data;
using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Managers;

public class MeasurementManager
{
    private readonly AppDbContext _db;

    public MeasurementManager(AppDbContext db)
    {
        _db = db;
    }

    public async Task<List<Measurement>> GetAllAsync(int? wellId = null, string? rock = null)
    {
        var query = _db.Measurements.AsNoTracking();
        if (wellId.HasValue)
            query = query.Where(m => m.WellId == wellId.Value);

        var items = await query.OrderBy(m => m.WellId).ThenBy(m => m.Depth).ToListAsync();

        // Фильтр по породе — в памяти: SQLite lower() не работает с кириллицей
        if (!string.IsNullOrWhiteSpace(rock))
        {
            var value = rock.Trim();
            items = items
                .Where(m => string.Equals(m.DominantRock, value, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        return items;
    }

    public Task<Measurement?> GetByIdAsync(int id) =>
        _db.Measurements.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id);

    public async Task<OperationResult<Measurement>> CreateAsync(Measurement measurement)
    {
        var errors = measurement.Validate();
        if (errors.Count > 0)
            return OperationResult<Measurement>.BadRequest(errors);

        if (!await _db.Wells.AnyAsync(w => w.Id == measurement.WellId))
            return OperationResult<Measurement>.BadRequest($"Скважина с Id = {measurement.WellId} не найдена");

        if (await _db.Measurements.AnyAsync(m => m.WellId == measurement.WellId && m.Depth == measurement.Depth))
            return OperationResult<Measurement>.BadRequest($"Измерение на глубине {measurement.Depth} м для этой скважины уже существует");

        _db.Measurements.Add(measurement);
        await _db.SaveChangesAsync();
        return OperationResult<Measurement>.Ok(measurement);
    }

    public async Task<OperationResult> UpdateAsync(int id, Measurement updated)
    {
        var measurement = await _db.Measurements.FirstOrDefaultAsync(m => m.Id == id);
        if (measurement == null)
            return OperationResult.NotFound();

        var errors = updated.Validate();
        if (errors.Count > 0)
            return OperationResult.BadRequest(errors);

        if (!await _db.Wells.AnyAsync(w => w.Id == updated.WellId))
            return OperationResult.BadRequest($"Скважина с Id = {updated.WellId} не найдена");

        if (await _db.Measurements.AnyAsync(m => m.Id != id && m.WellId == updated.WellId && m.Depth == updated.Depth))
            return OperationResult.BadRequest($"Измерение на глубине {updated.Depth} м для этой скважины уже существует");

        var oldWellId = measurement.WellId;
        var oldDepth = measurement.Depth;

        measurement.WellId = updated.WellId;
        measurement.Depth = updated.Depth;
        measurement.PressureAtm = updated.PressureAtm;
        measurement.TorqueKNm = updated.TorqueKNm;
        measurement.RopMh = updated.RopMh;
        measurement.Dmk = updated.Dmk;
        measurement.MudDensityIn = updated.MudDensityIn;
        measurement.TempOut = updated.TempOut;
        measurement.Methane = updated.Methane;
        measurement.Ethane = updated.Ethane;
        measurement.ArgillitePct = updated.ArgillitePct;
        measurement.SiltstonePct = updated.SiltstonePct;
        measurement.SandstonePct = updated.SandstonePct;
        measurement.DominantRock = updated.DominantRock;

        // Если измерение перенесли на другую глубину/скважину, старые прогнозы для прежнего места удаляем
        if (measurement.WellId != oldWellId || measurement.Depth != oldDepth)
            await _db.Forecasts
                .Where(f => f.WellId == oldWellId && f.Depth == oldDepth)
                .ExecuteDeleteAsync();

        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }

    public async Task<OperationResult> DeleteAsync(int id)
    {
        var measurement = await _db.Measurements.FirstOrDefaultAsync(m => m.Id == id);
        if (measurement == null)
            return OperationResult.NotFound();

        // Каскадно удаляем прогнозы на эту же глубину
        await _db.Forecasts
            .Where(f => f.WellId == measurement.WellId && f.Depth == measurement.Depth)
            .ExecuteDeleteAsync();

        _db.Measurements.Remove(measurement);
        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }
}
