# DrillingMonitorApi — мониторинг режимных параметров бурения (Web API + Angular)

Учебный проект по дисциплине «Кроссплатформенная разработка»: backend системы мониторинга
режимных параметров бурения по данным ГТИ скважины **78929ГБ** (Приобское месторождение, куст 618,
интервал 3438–5411 м с шагом 1 м).

- **Платформа:** .NET 10, ASP.NET Core с контроллерами
- **БД:** SQLite + EF Core 10 (`AppDbContext`, создание схемы через `EnsureCreatedAsync()`)
- **Архитектура:** `Controllers → Managers (scoped) → AppDbContext → SQLite`; бизнес-логика — в моделях
- **Авторизация:** JWT Bearer (роли `admin` и `user`)
- **Тесты API:** коллекция Bruno в папке `bruno/` (51 запрос, 78 проверок)
- **Клиентская часть:** Angular 22 + Angular Material в папке `frontend/` (`http://localhost:4200`)

## Запуск

```powershell
cd DrillingMonitorApi
dotnet run
```

Сервер слушает `http://localhost:5000`. При первом запуске приложение:
1. создаёт файл `drilling.db` и таблицы по модели (`db.Database.EnsureCreatedAsync()`);
2. наполняет пустые таблицы из `Data/Seed/measurements.csv` и `Data/Seed/forecasts.csv`.

Проверка: `GET http://localhost:5000/` → `DrillingMonitorApi работает`.

**Сброс базы к исходным данным:** остановить сервер и удалить файлы `drilling.db*`; при следующем
запуске база создастся и наполнится заново. Изменения через CRUD сохраняются между перезапусками.

Release-сборка:

```powershell
dotnet publish DrillingMonitorApi.csproj -c Release -o publish
cd publish
dotnet DrillingMonitorApi.dll --urls http://localhost:5000
```

В консоли должно быть `Hosting environment: Production`; файл `drilling.db` создаётся в папке `publish`.

### Учётные записи

| Логин | Пароль | Роль | Права |
|---|---|---|---|
| `user` | `user` | `user` | отчёты и чтение |
| `admin` | `admin` | `admin` | всё, включая POST/PUT/DELETE |

Пользователи хранятся в коде (`Data/UserStore.cs`), не в БД; пароли в открытом виде допустимы только
для учебного проекта.

## Клиентская часть (Angular)

```powershell
cd frontend
npm install
npm start
```

Приложение откроется на `http://localhost:4200` (API — `http://localhost:5000`, адрес задан в
`frontend/src/environments/environment.ts`). Вход: `user/user` или `admin/admin`.

Страницы: `/login` (форма входа с валидацией), `/reports` (3 отчёта во вкладках), `/charts`
(графики «факт vs прогноз» по глубине для M и P), `/wells`,
`/measurements`, `/forecasts` (таблица с сортировками и карточки, поиск/фильтры, формы
добавления/редактирования с валидацией, удаление — только для `admin`, для прогнозов — кнопка
«Пересчитать Naive»). Подробнее — в `frontend/README.md`.

## Структура проекта

```
DrillingMonitorApi/
├── Auth/AuthOptions.cs              # выпуск JWT: Issuer, Audience, ключ, claims, срок 60 мин
├── Controllers/                     # только приём запроса и вызов Manager (без DbContext)
│   ├── AuthController.cs            # POST api/auth/login, GET api/auth/me
│   ├── WellsController.cs
│   ├── MeasurementsController.cs
│   ├── ForecastsController.cs
│   └── ReportsController.cs         # 3 отчёта, [Authorize]
├── Data/
│   ├── AppDbContext.cs              # DbSet-ы, связи, уникальные индексы
│   ├── DbSeeder.cs                  # загрузка CSV в пустую БД
│   ├── UserStore.cs                 # пользователи JWT-входа
│   └── Seed/ measurements.csv, forecasts.csv
├── Dtos/ReportDtos.cs               # типы ответов отчётов
├── Managers/                        # доступ к данным и сценарии (async)
│   ├── OperationResult.cs           # Ok / NotFound / BadRequest / Conflict
│   ├── WellManager.cs
│   ├── MeasurementManager.cs
│   ├── ForecastManager.cs
│   └── ReportManager.cs
├── Models/                          # Well, Measurement, Forecast, ForecastMetrics, User
├── Properties/launchSettings.json   # профиль http, порт 5000
├── bruno/                           # коллекция Bruno
├── docs/Методичка.md                # методичка по проекту
├── appsettings.json                 # строка подключения ConnectionStrings:DrillingMonitor
├── DrillingMonitorApi.csproj
├── DrillingMonitorApi.sln / .slnx
└── README.md
```

## Модель предметной области (бизнес-логика в классах)

**`Well`** — скважина: `Name, Field, Cluster, DepthFrom, DepthTo`.
Методы: `Validate()`, `GetRegimeFlagRate(...)` (доля метров с признаками отклонения режима).

**`Measurement`** — измерение ГТИ на метре: `Depth, PressureAtm (P), TorqueKNm (M), RopMh, Dmk,
MudDensityIn, TempOut, Methane, Ethane, ArgillitePct?, SiltstonePct?, SandstonePct?, DominantRock`.
Методы: `Validate()`, `GetRockSharesSum()`, `TorqueChangeFrom`, `PressureChangeFrom`, `RopRatioFrom`,
`IsRopDropFrom`, `IsTorqueDropFrom`, `IsPressureJumpFrom`, `GetRegimeFlags(previous)`.

**`Forecast`** — прогноз модели на метре: `Depth, ModelName, PredictedTorque, PredictedPressure,
Source (import|builtin|manual)`. Методы: `Validate()`, `TorqueError`, `PressureError`, `GetStatus`
(«Норма / Внимание / Отклонение», пороги 0.3/0.5 кН·м и 2/3 атм), `IsVirtualSensorAlarm` (>0.5 кН·м или >3 атм).

**`ForecastMetrics`** — `Mae`, `Rmse`, `R2`, `DeltaR2`.

## База данных

- Провайдер: SQLite, строка подключения в `appsettings.json`:
  `"ConnectionStrings": { "DrillingMonitor": "Data Source=drilling.db" }`.
- Таблицы: `Wells`, `Measurements`, `Forecasts`.
- Связи: `Measurement.WellId → Wells.Id` (Restrict), `Forecast.WellId → Wells.Id` (Cascade).
- Индексы: уникальные `(WellId, Depth)` у измерений и `(WellId, Depth, ModelName)` у прогнозов,
  индекс по `Forecasts.ModelName`.
- Схема создаётся в `Program.cs` вызовом `await db.Database.EnsureCreatedAsync()` (если файла БД нет —
  таблицы, индексы и связи создаются по модели), затем `DbSeeder.SeedAsync(db)` наполняет пустые таблицы.
- Если изменить модель (`AppDbContext`/классы), нужно остановить сервер и удалить `drilling.db*` —
  при следующем запуске схема пересоздастся; данные снова загрузятся из CSV.
- Контроллеры **не работают с `AppDbContext` напрямую** — они вызывают методы `Managers`, которые
  зарегистрированы как scoped-сервисы и используют `async/await` (`ToListAsync`, `AnyAsync`,
  `ExecuteDeleteAsync`, `SaveChangesAsync`).

## Эндпоинты

### Аутентификация
| Метод | Адрес | Доступ | Назначение |
|---|---|---|---|
| POST | `/api/auth/login` | нет | `{ "login", "password" }` → `{ token, login, role }`; 401 при ошибке |
| GET | `/api/auth/me` | `[Authorize]` | логин и роль из токена |

### CRUD
| Метод | Адрес | Доступ | Ответы |
|---|---|---|---|
| GET | `/api/wells`, `/api/wells/{id}` | все | 200 / 404 |
| POST | `/api/wells` | **admin** | 201 + объект (+Location), 400, 401, 403 |
| PUT | `/api/wells/{id}` | **admin** | 204 / 404 / 400 |
| DELETE | `/api/wells/{id}` | **admin** | 204 / 404 / **409** (есть измерения) |
| GET | `/api/measurements?wellId=&rock=`, `/api/measurements/{id}` | все | 200 / 404 |
| POST | `/api/measurements` | **admin** | 201 / 400 (валидация, скважина, дубль глубины) |
| PUT | `/api/measurements/{id}` | **admin** | 204 / 404 / 400 |
| DELETE | `/api/measurements/{id}` | **admin** | 204 / 404 (каскадно удаляет прогнозы на эту глубину) |
| GET | `/api/forecasts?wellId=&model=&from=&to=`, `/api/forecasts/{id}`, `/api/forecasts/models` | все | 200 / 404 |
| POST | `/api/forecasts` | **admin** | 201 / 400 / **409** (дубль wellId+depth+model) |
| PUT | `/api/forecasts/{id}` | **admin** | 204 / 404 / 400 / 409 |
| DELETE | `/api/forecasts/{id}` | **admin** | 204 / 404 |
| POST | `/api/forecasts/build?wellId=1&model=Naive&replace=true` | **admin** | 200 — наивный прогноз на D+1 по факту на D; для прочих моделей 400 |

### Отчёты — `[Authorize]` на всём контроллере (без токена 401, с токеном `user` — 200)

| Метод | Адрес | Что возвращает |
|---|---|---|
| GET | `/api/reports/anomalies?model=Ridge&torqueThreshold=0.5&pressureThreshold=3` | Отклонения виртуального датчика (Join прогнозов, измерений, скважин) |
| GET | `/api/reports/wells/{id}/summary?model=Ridge` | Сводка по скважине: средние P/M/ROP, признаки режима, качество датчика, GroupBy по породам |
| GET | `/api/reports/models/quality?from=5190&to=5411` | Качество всех 7 моделей: MAE, RMSE, R², ΔR² по моменту и давлению (синтаксис запросов LINQ + `GroupBy`) |

## Данные

### Измерения (`measurements.csv`)
1974 строки из объединённого датасета ГТИ скважины 78929ГБ: глубина 3438–5411 м, P, M, механическая
скорость, ДМК, плотность раствора на входе, температура на выходе, метан, этан, доли пород
(аргиллит заполнен в 32 % точек), преобладающая порода (1402 песчаника, 572 алевролита).

### Прогнозы (`forecasts.csv`)
3024 строки = 7 ненейросетевых моделей × 432 точки (валидационный интервал 4940–5149 м — 210 точек,
контрольный 5190–5411 м — 222 точки). Значения взяты из `preds/*.npz` финального эксперимента:

| Модель (`modelName`) | Источник |
|---|---|
| `Naive` | наивный прогноз Y(t)=Y(t−1) |
| `Linear` | LinearRegression |
| `Ridge` | Ridge α=10 |
| `SVR` | RBF-SVR |
| `XGBoost` | XGBoost, среднее 10 seed’ов |
| `RandomForest` | RandomForestRegressor |
| `GradientBoosting` | HistGradientBoostingRegressor |

Нейросетевые модели и MLP в API не включены. Контрольные цифры (5190–5411, 222 точки):
XGBoost M 0.250/0.508 (MAE/R²), P 1.475/0.678; SVR M 0.250/0.461, P 1.379/0.711;
Linear M 0.290/0.369, P 1.368/0.721; Ridge M 0.290/0.368, P 1.367/0.723;
Naive M 0.321/−0.155, P 1.543/0.647; GradientBoosting M 0.366/0.143, P 1.560/0.661;
RandomForest M 0.464/−0.195, P 1.461/0.684.

## Коллекция Bruno

```powershell
# сервер запущен на http://localhost:5000
cd bruno
bru run . -r --env local
```

Ожидается `Requests: 51 (51 Passed)`, `Tests: 78/78`. Коллекция идемпотентна: тестовые объекты
создаются и удаляются в папке `8. Cleanup`, поэтому после прогона база возвращается к исходным данным.
Runtime-переменные (`adminToken`, `userToken`, `newWellId`, …) заполняются скриптами запросов.

## Границы проекта

- Нейросети обучаются в исследовательской части; API хранит измерения и прогнозы, считает отклонения,
  статусы, аномалии и метрики, отдаёт данные фронтенду.
- Встроенный расчёт для новых данных — только `Naive`; остальные прогнозы добавляются через CRUD
  или импортируются из Python-расчёта.
- `DominantRock` — отдельное поле из литологического описания, не максимум долей пород.
