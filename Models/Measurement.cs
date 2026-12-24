namespace DrillingMonitorApi.Models;

// Измерение ГТИ на одном метре проходки
public class Measurement
{
    public int Id { get; set; }
    public int WellId { get; set; }
    public double Depth { get; set; }

    public double PressureAtm { get; set; }      // Р нагнетания, атм
    public double TorqueKNm { get; set; }        // М на роторе, кН·м
    public double RopMh { get; set; }            // Механическая скорость, м/ч
    public double Dmk { get; set; }              // ДМК, мин/м
    public double MudDensityIn { get; set; }     // Плотность раствора на входе, г/см3
    public double TempOut { get; set; }          // Температура раствора на выходе, °C
    public double Methane { get; set; }          // Метан (C1), абс. %
    public double Ethane { get; set; }           // Этан (C2), абс. %

    public double? ArgillitePct { get; set; }    // Доля аргиллита, % (может отсутствовать)
    public double? SiltstonePct { get; set; }    // Доля алевролита, %
    public double? SandstonePct { get; set; }    // Доля песчаника, %
    public string DominantRock { get; set; } = ""; // Преобладающая порода по описанию шлама

    public List<string> Validate()
    {
        var errors = new List<string>();
        if (!double.IsFinite(Depth) || Depth <= 0)
            errors.Add("Глубина должна быть положительным числом");
        if (!double.IsFinite(PressureAtm) || PressureAtm <= 0)
            errors.Add("Давление нагнетания должно быть положительным");
        if (!double.IsFinite(TorqueKNm) || TorqueKNm < 0)
            errors.Add("Крутящий момент не может быть отрицательным");
        if (!double.IsFinite(RopMh) || RopMh <= 0)
            errors.Add("Механическая скорость должна быть положительной");
        if (!double.IsFinite(Dmk) || Dmk <= 0)
            errors.Add("ДМК должно быть положительным");
        if (!double.IsFinite(MudDensityIn) || MudDensityIn <= 0)
            errors.Add("Плотность раствора должна быть положительной");
        if (!double.IsFinite(TempOut) || TempOut <= 0)
            errors.Add("Температура на выходе должна быть положительной");
        if (!double.IsFinite(Methane) || Methane < 0)
            errors.Add("Метан не может быть отрицательным");
        if (!double.IsFinite(Ethane) || Ethane < 0)
            errors.Add("Этан не может быть отрицательным");
        if (string.IsNullOrWhiteSpace(DominantRock))
            errors.Add("Не указана преобладающая порода");

        foreach (var (name, value) in new[] { ("аргиллита", ArgillitePct), ("алевролита", SiltstonePct), ("песчаника", SandstonePct) })
        {
            if (value.HasValue && (!double.IsFinite(value.Value) || value.Value < 0 || value.Value > 100))
                errors.Add($"Доля {name} должна быть в диапазоне 0–100 %");
        }
        if (!errors.Any(e => e.StartsWith("Доля")) && GetRockSharesSum() > 100.01)
            errors.Add("Сумма долей пород не может превышать 100 %");

        return errors;
    }

    public double GetRockSharesSum() =>
        (ArgillitePct ?? 0) + (SiltstonePct ?? 0) + (SandstonePct ?? 0);

    public double TorqueChangeFrom(Measurement previous) =>
        TorqueKNm - previous.TorqueKNm;

    public double PressureChangeFrom(Measurement previous) =>
        PressureAtm - previous.PressureAtm;

    public double RopRatioFrom(Measurement previous) =>
        previous.RopMh <= 0 ? 0 : RopMh / previous.RopMh;

    // Провал механической скорости: текущая скорость не больше доли ratio от предыдущей
    public bool IsRopDropFrom(Measurement previous, double ratio = 0.5) =>
        RopRatioFrom(previous) <= ratio;

    // Провал момента: снижение за метр не меньше порога, кН·м
    public bool IsTorqueDropFrom(Measurement previous, double thresholdKNm = 1.0) =>
        TorqueChangeFrom(previous) <= -Math.Abs(thresholdKNm);

    // Скачок давления: изменение за метр по модулю не меньше порога, атм
    public bool IsPressureJumpFrom(Measurement previous, double thresholdAtm = 3.0) =>
        Math.Abs(PressureChangeFrom(previous)) >= Math.Abs(thresholdAtm);

    // Список признаков отклонения режима на этом метре относительно предыдущего
    public List<string> GetRegimeFlags(Measurement previous)
    {
        var flags = new List<string>();
        if (IsRopDropFrom(previous))
            flags.Add("Провал механической скорости");
        if (IsTorqueDropFrom(previous))
            flags.Add("Провал момента");
        if (IsPressureJumpFrom(previous))
            flags.Add("Скачок давления");
        return flags;
    }
}
