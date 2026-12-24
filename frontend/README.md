# Drilling Monitor — клиентская часть (Angular 22 + Angular Material)

SPA для `DrillingMonitorApi` (http://localhost:5000).

## Запуск

```powershell
cd frontend
npm install
npm start           # http://localhost:4200
```

Серверная часть должна быть запущена на `http://localhost:5000` (строка подключения — в `src/environments/environment.ts`, CORS на бэкенде открыт).

## Вход

- `user / user` — просмотр отчётов и данных;
- `admin / admin` — плюс добавление, редактирование и удаление.

## Возможности

- **Отчёты** (`/reports`): сводка по скважине, аномалии датчика, качество 7 моделей (MAE/RMSE/R²/ΔR²).
- **Графики** (`/charts`): факт ГТИ и прогноз выбранной модели по глубине для момента M и давления P (SVG, без внешних библиотек).
- **Скважины** (`/wells`), **Измерения ГТИ** (`/measurements`), **Прогнозы** (`/forecasts`):
  таблица с сортировками и карточки, постраничный вывод (по 25 записей), поиск и фильтры,
  формы добавления/редактирования с валидацией, удаление (admin).
- Для прогнозов также кнопка «Пересчитать Naive» (`POST /api/forecasts/build`).
- JWT в `localStorage`, interceptor добавляет `Authorization: Bearer`, guard защищает маршруты, при 401 — возврат на `/login`.

## Сборка

```powershell
npm run build       # dist/frontend
```
