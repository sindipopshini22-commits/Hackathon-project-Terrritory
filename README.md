# Territory — Your Zone 🗺️

> A real-world GPS territory conquest game inspired by Paper.io.

Territory transforms physical movement into competitive gameplay.  
Instead of controlling a character with keyboard inputs, players move in the real world using their smartphones and GPS location tracking to conquer territory on a live interactive map.

As users walk through the city, they leave digital trails behind them. By closing loops and returning safely to their owned zone, they capture new territory and expand their presence on the map.

Built as a hackathon MVP focused on geolocation systems, real-time map interaction, and territory management mechanics.

---

# Table of Contents

- Overview
- Features
- Demo Concept
- Technology Stack
- System Architecture
- Project Structure
- Installation
- Environment Variables
- Supabase Setup
- Running Locally
- Deployment
- GPS & Territory Logic
- Anti-Cheat System
- Database Schema
- API & Services
- Performance Considerations
- Current MVP Limitations
- Future Roadmap
- Troubleshooting
- Security Notes
- Contributing
- License

---

# Overview

Territory is an experimental location-based multiplayer-style game where players physically walk to conquer space on a shared digital map.

The project combines:

- GPS tracking
- Geospatial calculations
- Polygon territory creation
- Interactive mapping systems
- Competitive gameplay mechanics

The core idea is simple:

> Walk in the real world. Capture territory digitally.

---

# Features

## Core Gameplay

- Real-time GPS tracking
- Interactive map rendering
- Dynamic movement trail generation
- Territory capture through closed loops
- Territory ownership visualization
- Live score calculation
- Leaderboard system

---

## Technical Features

- Mobile-first responsive UI
- Geolocation API integration
- Haversine distance calculations
- Anti-cheat movement validation
- Supabase cloud database
- Realtime-ready architecture
- Lightweight frontend architecture
- Optimized GPS point filtering

---

## MVP Features

- Username-only login
- Persistent territory storage
- Unique player colors
- Zone rendering
- Session-based gameplay
- GPS movement tracking
- Speed validation

---

# Demo Concept

The gameplay loop:

1. User opens the application
2. GPS tracking begins
3. User walks physically
4. The app creates a digital trail
5. User closes the loop
6. Territory is captured
7. Score increases
8. Territory becomes visible to all players

The city becomes the game board.

---

# Technology Stack

## Frontend

| Technology | Purpose |
|---|---|
| React | UI Framework |
| Vite | Build Tool |
| Leaflet.js | Interactive Maps |
| React Router | Routing |
| CSS Modules / CSS | Styling |

---

## Backend

| Technology | Purpose |
|---|---|
| Supabase | Backend-as-a-Service |
| PostgreSQL | Database |
| Supabase Realtime | Realtime Infrastructure |

---

## Deployment

| Platform | Purpose |
|---|---|
| Netlify | Frontend Hosting |
| Vercel | Alternative Hosting |

---

# System Architecture

```plaintext
Mobile Device GPS
        ↓
Browser Geolocation API
        ↓
gpsService.js
        ↓
Validation & Anti-Cheat
        ↓
Zone Creation Logic
        ↓
Supabase Database
        ↓
Leaflet Map Rendering
```

---

# Project Structure

```plaintext
src/
├── components/
│   ├── MapView.jsx
│   ├── StartStopControls.jsx
│   ├── UserBadge.jsx
│   └── LeaderboardTable.jsx
│
├── pages/
│   ├── LoginPage.jsx
│   ├── GamePage.jsx
│   └── LeaderboardPage.jsx
│
├── services/
│   ├── supabaseClient.js
│   ├── gpsService.js
│   └── zoneService.js
│
├── utils/
│   └── geoUtils.js
│
├── App.jsx
└── main.jsx
```

---

# Installation

## Clone Repository

```bash
git clone YOUR_REPOSITORY_URL
cd territory
```

---

## Install Dependencies

```bash
npm install
```

---

# Environment Variables

Create a `.env` file in the root directory:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_anon_key
```

---

# Supabase Setup

## Step 1 — Create Project

Go to:

https://supabase.com

Create a new project.

---

## Step 2 — Database Schema

Open:

- SQL Editor
- New Query

Run:

```sql
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  color text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  points_json jsonb NOT NULL,
  color text NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

---

## Step 3 — Enable RLS

Enable Row Level Security for all tables.

---

## Step 4 — Policies

Example policies:

```sql
CREATE POLICY "Public read access"
ON zones
FOR SELECT
USING (true);

CREATE POLICY "Public insert access"
ON zones
FOR INSERT
WITH CHECK (true);
```

---

# Running Locally

Start development server:

```bash
npm run dev
```

Open:

```plaintext
http://localhost:5173
```

---

# Deployment

## Netlify

Build production bundle:

```bash
npm run build
```

Upload the `/dist` folder to Netlify.

Set environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

---

## Vercel

Deploy using:

```bash
npx vercel
```

Add environment variables in the Vercel dashboard.

---

# GPS & Territory Logic

## GPS Tracking

The application uses:

```js
navigator.geolocation.watchPosition()
```

with:

```js
enableHighAccuracy: true
```

---

## Point Filtering

Points are added only if:

- GPS accuracy ≤ 50 meters
- Distance from previous point ≥ 5 meters

This reduces noise and unnecessary updates.

---

# Territory Creation Logic

A territory is successfully created only if all conditions are met:

| Requirement | Value |
|---|---|
| Minimum GPS points | 10 |
| Minimum duration | 60 seconds |
| Minimum distance traveled | 100 meters |
| Loop closure distance | < 25 meters |
| Current speed | ≤ 25 km/h |

---

# Anti-Cheat System

To prevent abuse:

- Speed is calculated continuously
- Invalid GPS jumps are ignored
- Vehicle-speed movement is rejected

---

## Speed Formula

```plaintext
speed = distance / elapsed_time * 3.6
```

Distance is calculated using the Haversine formula.

---

## Speed Thresholds

| Speed | Status |
|---|---|
| 0–8 km/h | Walking |
| 8–20 km/h | Running |
| 20–25 km/h | Fast Movement |
| > 25 km/h | Invalid |

---

# Database Schema

## users

| Column | Type |
|---|---|
| id | uuid |
| username | text |
| color | text |
| created_at | timestamp |

---

## zones

| Column | Type |
|---|---|
| id | uuid |
| user_id | uuid |
| points_json | jsonb |
| color | text |
| created_at | timestamp |

---

# API & Services

## gpsService.js

Responsible for:

- GPS tracking
- Position updates
- Speed monitoring
- Accuracy validation

---

## zoneService.js

Responsible for:

- User creation
- Territory saving
- Leaderboard queries
- Database interactions

---

## geoUtils.js

Contains:

- Haversine calculations
- Distance calculations
- Speed calculations
- Polygon validation
- Loop closure checks

---

# Performance Considerations

The MVP includes several optimizations:

- GPS point filtering
- Minimal database writes
- Lightweight map rendering
- Reduced rerenders
- Distance thresholds
- Accuracy validation

---

# Current MVP Limitations

The current version intentionally keeps scope limited.

Not implemented yet:

- Live multiplayer
- Territory overlap resolution
- Territory stealing
- Push notifications
- Offline support
- WebSockets
- Authentication providers
- Matchmaking
- Team system
- Global realtime sync
- Mobile native app
- Background GPS tracking

---

# Future Roadmap

## Gameplay

- Realtime multiplayer
- Territory battles
- Clan system
- Ranked mode
- Daily missions
- Achievements
- Event zones

---

## Technical

- WebSocket architecture
- Redis caching
- Realtime synchronization
- Spatial indexing
- Polygon intersection handling
- Native mobile apps
- Offline sync
- Background tracking

---

# Troubleshooting

## GPS Not Working

Desktop browsers often provide inaccurate GPS data.

Use a real mobile device for proper testing.

---

## Map Not Rendering

Ensure Leaflet CSS is imported:

```js
import 'leaflet/dist/leaflet.css'
```

---

## Supabase Connection Error

Verify:

- Supabase URL
- anon public key
- RLS policies
- Environment variables

---

## Build Errors

Remove dependencies and reinstall:

```bash
rm -rf node_modules package-lock.json
npm install
```

---

# Security Notes

This project is currently an MVP.

Important notes:

- Public insert policies are enabled
- Authentication is simplified
- No production-grade anti-cheat exists yet
- GPS spoofing prevention is limited

For production deployment:

- Add authenticated users
- Add server-side validation
- Implement rate limiting
- Add replay protection
- Use signed requests

---

# Contributing

Contributions, improvements, and feedback are welcome.

Suggested areas:

- Multiplayer systems
- Map optimization
- Realtime sync
- Anti-cheat improvements
- UI/UX improvements
- Mobile optimization

---

# Vision

Territory explores the idea of transforming real-world movement into interactive gameplay.

Instead of pressing WASD keys, players physically move through cities and neighborhoods to expand their territory on a shared digital map.

The project sits at the intersection of:

- gaming,
- geolocation,
- fitness,
- social interaction,
- and augmented digital experiences.

---

# License

MIT License

Copyright (c) 2026 Territory
