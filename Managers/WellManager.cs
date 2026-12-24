using DrillingMonitorApi.Data;
using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Managers;

public class WellManager
{
    private readonly AppDbContext _db;

    public WellManager(AppDbContext db)
    {
        _db = db;
    }

    public Task<List<Well>> GetAllAsync() =>
        _db.Wells.AsNoTracking().OrderBy(w => w.Id).ToListAsync();

    public Task<Well?> GetByIdAsync(int id) =>
        _db.Wells.AsNoTracking().FirstOrDefaultAsync(w => w.Id == id);

    public async Task<OperationResult<Well>> CreateAsync(Well well)
    {
        var errors = well.Validate();
        if (errors.Count > 0)
            return OperationResult<Well>.BadRequest(errors);

        _db.Wells.Add(well);
        await _db.SaveChangesAsync();
        return OperationResult<Well>.Ok(well);
    }

    public async Task<OperationResult> UpdateAsync(int id, Well updated)
    {
        var well = await _db.Wells.FirstOrDefaultAsync(w => w.Id == id);
        if (well == null)
            return OperationResult.NotFound();

        var errors = updated.Validate();
        if (errors.Count > 0)
            return OperationResult.BadRequest(errors);

        well.Name = updated.Name;
        well.Field = updated.Field;
        well.Cluster = updated.Cluster;
        well.DepthFrom = updated.DepthFrom;
        well.DepthTo = updated.DepthTo;
        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }

    public async Task<OperationResult> DeleteAsync(int id)
    {
        var well = await _db.Wells.FirstOrDefaultAsync(w => w.Id == id);
        if (well == null)
            return OperationResult.NotFound();

        if (await _db.Measurements.AnyAsync(m => m.WellId == id))
            return OperationResult.Conflict("На скважине есть измерения — сначала удалите их");

        // Прогнозы скважины удаляются каскадно (OnDelete(Cascade) в AppDbContext)
        _db.Wells.Remove(well);
        await _db.SaveChangesAsync();
        return OperationResult.Ok();
    }
}
