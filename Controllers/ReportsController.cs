using DrillingMonitorApi.Managers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DrillingMonitorApi.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly ReportManager _reports;

    public ReportsController(ReportManager reports)
    {
        _reports = reports;
    }

    // Отчёт 1. Отклонения виртуального датчика по выбранной модели
    // GET: api/reports/anomalies?model=Ridge&torqueThreshold=0.5&pressureThreshold=3
    [HttpGet("anomalies")]
    public async Task<IActionResult> GetAnomalies(
        [FromQuery] string model = "Ridge",
        [FromQuery] double torqueThreshold = 0.5,
        [FromQuery] double pressureThreshold = 3.0,
        [FromQuery] int? wellId = null)
    {
        var result = await _reports.GetAnomaliesAsync(model, torqueThreshold, pressureThreshold, wellId);
        return Ok(result);
    }

    // Отчёт 2. Сводка по скважине: средние, KPI, распределение по породам
    // GET: api/reports/wells/1/summary?model=Ridge
    [HttpGet("wells/{id}/summary")]
    public async Task<IActionResult> GetWellSummary(int id, [FromQuery] string model = "Ridge")
    {
        var result = await _reports.GetWellSummaryAsync(id, model);
        if (result == null)
            return NotFound();
        return Ok(result);
    }

    // Отчёт 3. Качество моделей на интервале глубин (по умолчанию контрольный 5190–5411)
    // GET: api/reports/models/quality?from=5190&to=5411
    [HttpGet("models/quality")]
    public async Task<IActionResult> GetModelsQuality(
        [FromQuery(Name = "from")] double depthFrom = 5190,
        [FromQuery(Name = "to")] double depthTo = 5411)
    {
        var result = await _reports.GetModelsQualityAsync(depthFrom, depthTo);
        return Ok(result);
    }
}
