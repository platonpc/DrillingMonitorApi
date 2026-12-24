using DrillingMonitorApi.Managers;
using DrillingMonitorApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DrillingMonitorApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MeasurementsController : ControllerBase
{
    private readonly MeasurementManager _measurements;

    public MeasurementsController(MeasurementManager measurements)
    {
        _measurements = measurements;
    }

    // GET: api/measurements?wellId=1&rock=Песчаник
    [HttpGet]
    public async Task<IEnumerable<Measurement>> GetAll(
        [FromQuery] int? wellId = null,
        [FromQuery] string? rock = null) =>
        await _measurements.GetAllAsync(wellId, rock);

    // GET: api/measurements/10
    [HttpGet("{id}")]
    public async Task<ActionResult<Measurement>> GetById(int id)
    {
        var measurement = await _measurements.GetByIdAsync(id);
        if (measurement == null)
            return NotFound();
        return measurement;
    }

    // POST: api/measurements
    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<Measurement>> Create(Measurement measurement)
    {
        var result = await _measurements.CreateAsync(measurement);
        if (result.Status == OperationStatus.BadRequest)
            return result.Errors != null ? BadRequest(result.Errors) : BadRequest(result.Error);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    // PUT: api/measurements/10
    [HttpPut("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Update(int id, Measurement updated)
    {
        var result = await _measurements.UpdateAsync(id, updated);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        if (result.Status == OperationStatus.BadRequest)
            return result.Errors != null ? BadRequest(result.Errors) : BadRequest(result.Error);
        return NoContent();
    }

    // DELETE: api/measurements/10
    [HttpDelete("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var result = await _measurements.DeleteAsync(id);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        return NoContent();
    }
}
