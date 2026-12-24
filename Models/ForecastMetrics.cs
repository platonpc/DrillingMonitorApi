namespace DrillingMonitorApi.Models;

//Метрики качества прогноза (MAE, RMSE, R²) для отчётов
public static class ForecastMetrics
{
    public static double Mae(IReadOnlyList<double> actual, IReadOnlyList<double> predicted)
    {
        if (actual.Count == 0 || actual.Count != predicted.Count)
            return 0.0;
        double sum = 0;
        for (int i = 0; i < actual.Count; i++)
            sum += Math.Abs(actual[i] - predicted[i]);
        return sum / actual.Count;
    }

    public static double Rmse(IReadOnlyList<double> actual, IReadOnlyList<double> predicted)
    {
        if (actual.Count == 0 || actual.Count != predicted.Count)
            return 0.0;
        double sum = 0;
        for (int i = 0; i < actual.Count; i++)
        {
            double e = actual[i] - predicted[i];
            sum += e * e;
        }
        return Math.Sqrt(sum / actual.Count);
    }

    public static double R2(IReadOnlyList<double> actual, IReadOnlyList<double> predicted)
    {
        if (actual.Count == 0 || actual.Count != predicted.Count)
            return 0.0;
        double mean = actual.Average();
        double sse = 0, sst = 0;
        for (int i = 0; i < actual.Count; i++)
        {
            double e = actual[i] - predicted[i];
            sse += e * e;
            double d = actual[i] - mean;
            sst += d * d;
        }
        return sst <= 0 ? 0.0 : 1.0 - sse / sst;
    }

    // R² приращения: прогноз изменения за метр (predicted(t) − actual(t−1)) против фактического изменения (actual(t) − actual(t−1))
    public static double DeltaR2(
        IReadOnlyList<double> actual,
        IReadOnlyList<double> predicted,
        IReadOnlyList<double> previousActual)
    {
        if (actual.Count == 0 || actual.Count != predicted.Count || actual.Count != previousActual.Count)
            return 0.0;
        var deltaActual = new List<double>(actual.Count);
        var deltaPredicted = new List<double>(actual.Count);
        for (int i = 0; i < actual.Count; i++)
        {
            deltaActual.Add(actual[i] - previousActual[i]);
            deltaPredicted.Add(predicted[i] - previousActual[i]);
        }
        return R2(deltaActual, deltaPredicted);
    }
}
