export interface Well {
  id: number;
  name: string;
  field: string;
  cluster: string;
  depthFrom: number;
  depthTo: number;
}

export interface Measurement {
  id: number;
  wellId: number;
  depth: number;
  pressureAtm: number;
  torqueKNm: number;
  ropMh: number;
  dmk: number;
  mudDensityIn: number;
  tempOut: number;
  methane: number;
  ethane: number;
  argillitePct: number | null;
  siltstonePct: number | null;
  sandstonePct: number | null;
  dominantRock: string;
}

export interface Forecast {
  id: number;
  wellId: number;
  depth: number;
  modelName: string;
  predictedTorque: number;
  predictedPressure: number;
  source: string;
}

export interface LoginResponse {
  token: string;
  login: string;
  role: string;
}

export interface MetricSet {
  mae: number;
  rmse: number;
  r2: number;
  deltaR2: number;
}

export interface ModelQuality {
  model: string;
  points: number;
  torque: MetricSet;
  pressure: MetricSet;
}

export interface Anomaly {
  well: string;
  depth: number;
  rock: string;
  model: string;
  torqueFact: number;
  torqueForecast: number;
  torqueError: number;
  pressureFact: number;
  pressureForecast: number;
  pressureError: number;
  status: string;
}

export interface RockSummary {
  rock: string;
  count: number;
  avgRopMh: number;
  avgTorqueKNm: number;
  avgPressureAtm: number;
}

export interface WellSummary {
  name: string;
  field: string;
  cluster: string;
  depthFrom: number;
  depthTo: number;
  measurementCount: number;
  avgPressureAtm: number;
  avgTorqueKNm: number;
  avgRopMh: number;
  regimeFlagRatePercent: number;
  regimeFlags: { ropDrops: number; torqueDrops: number; pressureJumps: number };
  forecastModel: string;
  forecastPoints: number;
  anomalies: number;
  anomalyRatePercent: number;
  byRock: RockSummary[];
}

export interface BuildResult {
  wellId: number;
  model: string;
  created: number;
  skipped: number;
  message: string;
}
