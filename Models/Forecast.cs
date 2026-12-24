namespace DrillingMonitorApi.Models;

//Прогноз модели на одном метре (ожидаемые Р и М)
public class Forecast
{
    public int Id { get; set; }
    public int WellId { get; set; }
    public double Depth { get; set; }
    public string ModelName { get; set; } = "";
    public double PredictedTorque { get; set; }    // кН·м
    public double PredictedPressure { get; set; }  // атм
    public string Source { get; set; } = "manual"; // import | builtin | manual

    public List<string> Validate()
    {
        var errors = new List<string>();
        if (!double.IsFinite(Depth) || Depth <= 0)
            errors.Add("Глубина прогноза должна быть положительной");
        if (string.IsNullOrWhiteSpace(ModelName))
            errors.Add("Не указана модель прогноза");
        if (!double.IsFinite(PredictedTorque) || PredictedTorque < 0)
            errors.Add("Прогнозируемый момент должен быть неотрицательным");
        if (!double.IsFinite(PredictedPressure) || PredictedPressure <= 0)
            errors.Add("Прогнозируемое давление должно быть положительным");
        return errors;
    }

    public double TorqueError(Measurement actual) =>
        PredictedTorque - actual.TorqueKNm;

    public double PressureError(Measurement actual) =>
        PredictedPressure - actual.PressureAtm;

    //Статус виртуального датчика: Норма / Внимание / Отклонение
    public string GetStatus(Measurement actual,
        double torqueWarn = 0.3, double torqueAlarm = 0.5,
        double pressureWarn = 2.0, double pressureAlarm = 3.0)
    {
        double dt = Math.Abs(TorqueError(actual));
        double dp = Math.Abs(PressureError(actual));
        if (dt >= torqueAlarm || dp >= pressureAlarm)
            return "Отклонение";
        if (dt >= torqueWarn || dp >= pressureWarn)
            return "Внимание";
        return "Норма";
    }

    //Сигнал виртуального датчика: расхождение прогноза с фактом выше порогов
    public bool IsVirtualSensorAlarm(Measurement actual,
        double torqueThreshold = 0.5, double pressureThreshold = 3.0) =>
        Math.Abs(TorqueError(actual)) > torqueThreshold ||
        Math.Abs(PressureError(actual)) > pressureThreshold;
}
