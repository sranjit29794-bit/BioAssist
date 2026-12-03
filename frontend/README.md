# BioAssist AI Frontend

Standalone React + TanStack Start frontend for Biorad Medisys (`DISTRIBUTOR` and `ADMIN` portals).

## Run

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` (`VITE_USE_MOCK=true` runs on local `localStorage`-persisted mock data; set `VITE_USE_MOCK=false` and `VITE_API_BASE_URL=http://localhost:8000/api` for the FastAPI backend).

## Demo Credentials (Mock Mode)

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Distributor | `distributor@demo.com` | `demo1234` | Normal access (`must_change_password: false`) |
| Admin | `admin@demo.com` | `demo1234` | Normal access (`must_change_password: false`) |
| Distributor (first login) | `newdistributor@demo.com` | `temp1234` | Forced password change (`must_change_password: true`) |
