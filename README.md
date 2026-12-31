# DayCraft — Weather-Smart Trip Day Planner

A hackathon Trip Day Planner built with **React + Vite** and **Node + Express**, powered by **Produck's REST API** (`https://agentic.tryproduck.com/api/v1`).

**Live Demo:** https://daycraft-gamma.vercel.app/

## Screenshots

![alt text](image.png)

![alt text](image-1.png)

## Features
- **City-based day planning:** Enter any city (or pick a preset city) to generate a **Morning, Afternoon, and Evening** itinerary.
- **Weather-adaptive recommendations:** Fetches live 24-hour temperature and precipitation probability via Produck (`open-meteo-geocoding` + `open-meteo`) and automatically prioritizes **indoor** venues (museums, galleries, historic halls) when rain is likely (`>= 40%`).
- **Live place discovery:** Discovers and parses curated venues via Produck (`tavily:post:/search`).
- **Interactive UI:** 24-hour clickable rain & temperature strip, period highlighting, indoor/outdoor filter pills, expandable place details, and live/cached Produck telemetry.
- **Resilience:** In-memory TTL caching, clear error messages, and one automatic retry on transient failures.

## Setup
1. Ensure `.env` exists at the project root (already excluded in `.gitignore`):
   ```env
   PORT=3001
   PRODUCK_API_KEY=your_produck_api_key_here
   ```
2. Install dependencies:
   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```
3. Run backend + frontend in development (two terminals):
   ```powershell
   npm run dev:server
   npm run dev:client
   ```
   Or build the React app and serve everything from Express on `http://localhost:3001`:
   ```powershell
   npm run build
   npm start
   ```
