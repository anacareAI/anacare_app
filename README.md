# AnaCare — Cost Intelligence Platform

## Structure
```
anacare/
├── backend/          Python FastAPI server
│   ├── main.py       API entry point
│   ├── core/         Calculator + comparator
│   ├── ingestion/    S3 loader, CMS ingestor, uploader
│   ├── rules/        Schema + episode definitions
│   ├── tests/        Test suite + mock data
│   └── scripts/      Pipeline + batch demo
└── frontend/         React + TypeScript + Vite
    └── src/
        ├── components/   MetricCard, ProviderTable, BenefitStatePanel, etc.
        ├── pages/        Dashboard
        ├── hooks/        useCompare
        └── lib/          api.ts, types.ts, format.ts
```

## Quick start

### 1. Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
# → http://localhost:8000
# → http://localhost:8000/docs  (auto-generated API docs)
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### 3. Run tests
```bash
cd backend
python -m tests.test_suite
```

## Environment
By default the backend runs on **mock data** — no AWS needed.
To switch to real S3 data, set `USE_LIVE_S3=true` in `.env`.

## API
| Method | Path            | Description                        |
|--------|-----------------|------------------------------------|
| GET    | /health         | Health check                       |
| GET    | /api/episodes   | List all episode definitions       |
| GET    | /api/cpt-codes  | List all supported CPT codes       |
| GET    | /api/hospitals  | List hospitals in rate data        |
| POST   | /api/compare    | Compare providers for an episode   |

### POST /api/compare
```json
{
  "episode_key": "total_knee_replacement",
  "deductible_remaining": 500.0,
  "coinsurance_rate": 0.20,
  "episode_copay": 0.0
}
```
