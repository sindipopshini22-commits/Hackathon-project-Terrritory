# Territory — Zona Jote 🗺️

GPS territory game MVP për hackathon. Eci, krijo rreth, zotëro zonën.

## Stack

- **Frontend**: React + Vite + Leaflet.js
- **Backend**: Supabase (PostgreSQL)
- **Deploy**: Netlify / Vercel

---

## Setup në 10 minuta

### 1. Supabase

1. Shko te [supabase.com](https://supabase.com) → krijo projekt të ri
2. Hap **SQL Editor** → **New Query**
3. Copy-paste të gjithë `supabase_schema.sql` → Run
4. Shko te **Project Settings → API**:
   - Kopjo `Project URL`
   - Kopjo `anon` key (public)

### 2. Environment Variables

Krijo `.env` file (mos e commit!):

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```

### 3. Local Dev

```bash
npm install
npm run dev
```

Hap `http://localhost:5173`

### 4. Deploy

**Netlify** (recommended):
```bash
npm run build
# Drag & drop /dist folder në Netlify
# Ose: connect GitHub repo
# Set env vars në Netlify → Site Settings → Environment Variables
```

**Vercel**:
```bash
npx vercel
# Set env vars: vercel env add VITE_SUPABASE_URL
```

---

## Struktura

```
src/
├── components/
│   ├── MapView.jsx          # Leaflet map me zones dhe GPS marker
│   ├── StartStopControls.jsx # Butonat Start/Stop/Zone
│   ├── UserBadge.jsx        # User chip me ngjyrë
│   └── LeaderboardTable.jsx # Rankings table
│
├── pages/
│   ├── LoginPage.jsx        # Username-only login
│   ├── GamePage.jsx         # Loja kryesore + GPS tracking
│   └── LeaderboardPage.jsx  # Rankings
│
├── services/
│   ├── supabaseClient.js    # Supabase instance
│   ├── gpsService.js        # watchPosition wrapper
│   └── zoneService.js       # DB operations (login, saveZone, leaderboard)
│
├── utils/
│   └── geoUtils.js          # Haversine, speed calc, zone validation
│
├── App.jsx                  # Router
└── main.jsx
```

---

## Game Rules

### GPS Tracking
- `enableHighAccuracy: true`, accuracy threshold `≤ 50m`
- Pikat shtohen vetëm nëse distanca `≥ 5m` nga pika e fundit

### Anti-Cheat
- Shpejtësia llogaritet me Haversine: `distance / elapsedTime * 3.6`
- `> 25 km/h` → pika injorohet, nuk shtohet në rrugë

| km/h | Status |
|------|--------|
| 0–8 | Walking 🚶 |
| 8–20 | Running 🏃 |
| 20–25 | Fast Movement ⚡ |
| > 25 | Invalid ❌ |

### Zone Creation
Krijohet zonë vetëm kur:
- ≥ 10 pika GPS
- ≥ 60 sekonda elapsed
- ≥ 100m distancë totale
- Pika aktuale `< 25m` nga pika fillestare (loop i mbyllur)
- Shpejtësia aktuale ≤ 25 km/h

---

## Databaza

```sql
users (id, username, color, created_at)
zones (id, user_id, points_json, color, created_at)
```

RLS policies: read public, insert public (no auth — MVP).

---

## Limits MVP (nuk janë implementuar)
- Live multiplayer
- Territory stealing / overlap
- Offline mode
- Notifications push
- Admin panel

---

## Troubleshooting

**GPS nuk funksionon në browser desktop**: Normal. Testoje në telefon.

**Supabase "Failed to fetch"**: Kontrollo VITE_SUPABASE_URL dhe anon key. Kontrollo RLS policies.

**Harta nuk shfaqet**: Kontrollo se `leaflet/dist/leaflet.css` importohet (bëhet në `index.html`).
