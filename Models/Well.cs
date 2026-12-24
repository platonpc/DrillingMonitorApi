namespace DrillingMonitorApi.Models;

// Скважина — объект мониторинга
public class Well
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Field { get; set; } = "";
    public string Cluster { get; set; } = "";
    public double DepthFrom { get; set; }
    public double DepthTo { get; set; }

    public List<string> Validate()
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(Name))
            errors.Add("Название скважины не может быть пустым");
        if (string.IsNullOrWhiteSpace(Field))
            errors.Add("Не указано месторождение");
        if (string.IsNullOrWhiteSpace(Cluster))
            errors.Add("Не указан куст");
        if (DepthFrom <= 0 || DepthTo <= DepthFrom)
            errors.Add("Интервал глубин задан неверно: нужно 0 < DepthFrom < DepthTo");
        return errors;
    }

    // Доля метров с признаками отклонения режима (KPI скважины) 
    public double GetRegimeFlagRate(IEnumerable<Measurement> allMeasurements)
    {
        var ordered = allMeasurements
            .Where(m => m.WellId == Id)
            .OrderBy(m => m.Depth)
            .ToList();
        if (ordered.Count <= 1)
            return 0.0;

        int flagged = 0;
        for (int i = 1; i < ordered.Count; i++)
            if (ordered[i].GetRegimeFlags(ordered[i - 1]).Count > 0)
                flagged++;

        return (double)flagged / (ordered.Count - 1);
    }
}
