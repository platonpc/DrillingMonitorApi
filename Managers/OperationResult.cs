namespace DrillingMonitorApi.Managers;

public enum OperationStatus
{
    Ok,
    NotFound,
    BadRequest,
    Conflict
}

public class OperationResult
{
    public OperationStatus Status { get; init; }
    public string? Error { get; init; }
    public List<string>? Errors { get; init; }

    public static OperationResult Ok() => new() { Status = OperationStatus.Ok };
    public static OperationResult NotFound() => new() { Status = OperationStatus.NotFound };
    public static OperationResult BadRequest(string error) => new() { Status = OperationStatus.BadRequest, Error = error };
    public static OperationResult BadRequest(IEnumerable<string> errors) => new() { Status = OperationStatus.BadRequest, Errors = errors.ToList() };
    public static OperationResult Conflict(string error) => new() { Status = OperationStatus.Conflict, Error = error };
}

public class OperationResult<T>
{
    public OperationStatus Status { get; init; }
    public string? Error { get; init; }
    public List<string>? Errors { get; init; }
    public T? Value { get; init; }

    public static OperationResult<T> Ok(T value) => new() { Status = OperationStatus.Ok, Value = value };
    public static OperationResult<T> NotFound() => new() { Status = OperationStatus.NotFound };
    public static OperationResult<T> BadRequest(string error) => new() { Status = OperationStatus.BadRequest, Error = error };
    public static OperationResult<T> BadRequest(IEnumerable<string> errors) => new() { Status = OperationStatus.BadRequest, Errors = errors.ToList() };
    public static OperationResult<T> Conflict(string error) => new() { Status = OperationStatus.Conflict, Error = error };
}
