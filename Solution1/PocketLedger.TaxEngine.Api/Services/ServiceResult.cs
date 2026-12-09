namespace PocketLedger.TaxEngine.Api.Services
{
    /// <summary>
    /// Outcome of a service call: either a value, or an HTTP status and a
    /// message the controller can return as-is.
    /// </summary>
    public class ServiceResult<T>
    {
        public T? Value { get; init; }
        public int Status { get; init; } = StatusCodes.Status200OK;
        public string? Error { get; init; }
        public bool Ok => Error is null;

        public static ServiceResult<T> Success(T value, int status = StatusCodes.Status200OK) =>
            new() { Value = value, Status = status };

        public static ServiceResult<T> Fail(int status, string error) =>
            new() { Status = status, Error = error };
    }
}
