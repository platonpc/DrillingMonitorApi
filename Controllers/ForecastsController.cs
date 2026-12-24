using DrillingMonitorApi.Managers;
using DrillingMonitorApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DrillingMonitorApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ForecastsController : ControllerBase
{
    private readonly ForecastManager _forecasts;

    public ForecastsController(ForecastManager forecasts)
    {
        _forecasts = forecasts;
    }

    // GET: api/forecasts?wellId=1&model=Ridge&from=5190&to=5200
    [HttpGet]
    public async Task<IEnumerable<Forecast>> GetAll(
        [FromQuery] int? wellId = null,
        [FromQuery] string? model = null,
        [FromQuery] double? from = null,
        [FromQuery] double? to = null) =>
        await _forecasts.GetAllAsync(wellId, model, from, to);

    // GET: api/forecasts/models
    [HttpGet("models")]
    public async Task<IEnumerable<string>> GetModels() => await _forecasts.GetModelsAsync();

    // GET: api/forecasts/10
    [HttpGet("{id}")]
    public async Task<ActionResult<Forecast>> GetById(int id)
    {
        var forecast = await _forecasts.GetByIdAsync(id);
        if (forecast == null)
            return NotFound();
        return forecast;
    }

    // POST: api/forecasts
    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<Forecast>> Create(Forecast forecast)
    {
        var result = await _forecasts.CreateAsync(forecast);
        if (result.Status == OperationStatus.BadRequest)
            return result.Errors != null ? BadRequest(result.Errors) : BadRequest(result.Error);
        if (result.Status == OperationStatus.Conflict)
            return Conflict(result.Error);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    // PUT: api/forecasts/10
    [HttpPut("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Update(int id, Forecast updated)
    {
        var result = await _forecasts.UpdateAsync(id, updated);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        if (result.Status == OperationStatus.BadRequest)
            return result.Errors != null ? BadRequest(result.Errors) : BadRequest(result.Error);
        if (result.Status == OperationStatus.Conflict)
            return Conflict(result.Error);
        return NoContent();
    }

    // DELETE: api/forecasts/10
    [HttpDelete("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var result = await _forecasts.DeleteAsync(id);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        return NoContent();
    }

    // POST: api/forecasts/build?wellId=1&model=Naive&replace=true
    [HttpPost("build")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Build(
        [FromQuery] int wellId,
        [FromQuery] string model = "Naive",
        [FromQuery] bool replace = true)
    {
        var result = await _forecasts.BuildNaiveAsync(wellId, model, replace);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        if (result.Status == OperationStatus.BadRequest)
            return BadRequest(result.Errors);

        return Ok(new
        {
            wellId,
            model = "Naive",
            created = result.Value.Created,
            skipped = result.Value.Skipped,
            message = "Наивный прогноз: значение на глубине D+1 равно факту на глубине D"
        });
    }
}
