namespace DrillingMonitorApi.Dtos;

public class AnomalyDto
{
    public string Well { get; set; } = "";
    public double Depth { get; set; }
    public string Rock { get; set; } = "";
    public string Model { get; set; } = "";
    public double TorqueFact { get; set; }
    public double TorqueForecast { get; set; }
    public double TorqueError { get; set; }
    public double PressureFact { get; set; }
    public double PressureForecast { get; set; }
    public double PressureError { get; set; }
    public string Status { get; set; } = "";
}

public class RegimeFlagsDto
{
    public int RopDrops { get; set; }
    public int TorqueDrops { get; set; }
    public int PressureJumps { get; set; }
}

public class RockSummaryDto
{
    public string Rock { get; set; } = "";
    public int Count { get; set; }
    public double AvgRopMh { get; set; }
    public double AvgTorqueKNm { get; set; }
    public double AvgPressureAtm { get; set; }
}

public class WellSummaryDto
{
    public string Name { get; set; } = "";
    public string Field { get; set; } = "";
    public string Cluster { get; set; } = "";
    public double DepthFrom { get; set; }
    public double DepthTo { get; set; }
    public int MeasurementCount { get; set; }
    public double AvgPressureAtm { get; set; }
    public double AvgTorqueKNm { get; set; }
    public double AvgRopMh { get; set; }
    public double RegimeFlagRatePercent { get; set; }
    public RegimeFlagsDto RegimeFlags { get; set; } = new();
    public string ForecastModel { get; set; } = "";
    public int ForecastPoints { get; set; }
    public int Anomalies { get; set; }
    public double AnomalyRatePercent { get; set; }
    public List<RockSummaryDto> ByRock { get; set; } = new();
}

public class MetricSetDto
{
    public double Mae { get; set; }
    public double Rmse { get; set; }
    public double R2 { get; set; }
    public double DeltaR2 { get; set; }
}

public class ModelQualityDto
{
    public string Model { get; set; } = "";
    public int Points { get; set; }
    public MetricSetDto Torque { get; set; } = new();
    public MetricSetDto Pressure { get; set; } = new();
}


