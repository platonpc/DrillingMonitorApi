using DrillingMonitorApi.Managers;
using DrillingMonitorApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DrillingMonitorApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WellsController : ControllerBase
{
    private readonly WellManager _wells;

    public WellsController(WellManager wells)
    {
        _wells = wells;
    }

    // GET: api/wells
    [HttpGet]
    public async Task<IEnumerable<Well>> GetAll() => await _wells.GetAllAsync();

    // GET: api/wells/1
    [HttpGet("{id}")]
    public async Task<ActionResult<Well>> GetById(int id)
    {
        var well = await _wells.GetByIdAsync(id);
        if (well == null)
            return NotFound();
        return well;
    }

    // POST: api/wells
    [HttpPost]
    [Authorize(Roles = "admin")]
    public async Task<ActionResult<Well>> Create(Well well)
    {
        var result = await _wells.CreateAsync(well);
        if (result.Status == OperationStatus.BadRequest)
            return BadRequest(result.Errors);
        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }

    // PUT: api/wells/1
    [HttpPut("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Update(int id, Well updated)
    {
        var result = await _wells.UpdateAsync(id, updated);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        if (result.Status == OperationStatus.BadRequest)
            return result.Errors != null ? BadRequest(result.Errors) : BadRequest(result.Error);
        return NoContent();
    }

    // DELETE: api/wells/1
    [HttpDelete("{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var result = await _wells.DeleteAsync(id);
        if (result.Status == OperationStatus.NotFound)
            return NotFound();
        if (result.Status == OperationStatus.Conflict)
            return Conflict(result.Error);
        return NoContent();
    }
}
