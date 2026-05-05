# 🔧 RoadRescue — Location-Based Roadside Breakdown Platform

A full-stack MERN application where **drivers** post breakdown requests and **mechanics within 10 km** see and accept them in real time — with full geolocation filtering built in.

---

## 📁 Project Structure

```
breakdown-app/
│
├── backend/
│   ├── .env.example
│   ├── index.js                   ← Express + Socket.IO + mechanic socket map
│   ├── middleware/
│   │   └── auth.js                ← JWT verification + role guard
│   ├── models/
│   │   ├── User.js                ← Driver & Mechanic schema; 2dsphere index on workshopLocation.geo
│   │   └── BreakdownRequest.js    ← Request model with location.geo GeoJSON
│   └── routes/
│       ├── auth.js                ← Register/Login/Profile; buildWorkshopLocation helper
│       ├── requests.js            ← Geo-filtered POST + GET /open; Haversine distance calc
│       └── mechanic.js            ← Availability toggle, stats
│
└── frontend/
    ├── .env
    └── src/
        ├── hooks/useSocket.js         ← Emits register_user on connect (for socket map)
        ├── pages/
        │   ├── AuthPage.jsx           ← GPS button + workshop fields for mechanics
        │   ├── DriverDashboard.jsx    ← GPS button for breakdown location + sends lat/lng
        │   ├── MechanicDashboard.jsx  ← Shows "X km away" badge on each job card
        │   ├── ProfilePage.jsx        ← Mechanics can update workshop location + GPS
        │   ├── DriverHistory.jsx
        │   ├── MechanicHistory.jsx
        │   └── Landing.jsx
        └── components/
            ├── Navbar.jsx
            └── ProtectedRoute.jsx
```

---

## ⚙️ How to Run

### Requirements
- Node.js v18+
- MongoDB (local or Atlas)

### Step 1 — Backend
```bash
cd backend
cp .env.example .env
# Edit .env: set MONGODB_URI and JWT_SECRET
npm install
npm run dev       # → http://localhost:5000
```

### Step 2 — Frontend (new terminal)
```bash
cd frontend
npm install
npm run dev       # → http://localhost:3000
```

---

## 🌍 Complete Flow — With Geo-Filtering

### ─── MECHANIC SETUP ───────────────────────────────────────────────

**Step 1 — Mechanic Registers**
- Goes to `/register`, selects "I'm a Mechanic"
- Fills: Name, Email, Password, Phone, Specialization, Experience
- **NEW: Workshop Location section**
  - Can type a landmark/address manually
  - OR click **"🎯 Use GPS"** → browser asks for permission → auto-fills address + lat/lng via Nominatim reverse geocode
  - Lat/lng are stored in MongoDB as `workshopLocation: { address, lat, lng, geo: { type:'Point', coordinates:[lng,lat] } }`
- Workshop address is **required** — mechanics cannot register without it
- After register → lands on Mechanic Dashboard

**Step 2 — Mechanic Goes Online**
- Dashboard shows **Available / Unavailable toggle**
- Mechanic clicks to go green/online
- When the page loads, their socket emits `register_user { userId, role:'mechanic' }` to the backend, which stores `mechanicSocketMap[userId] = socketId`

---

### ─── DRIVER POSTS A REQUEST ────────────────────────────────────────

**Step 3 — Driver Registers & Posts**
- Registers with Vehicle Type + Number
- On Dashboard, fills the breakdown form
- **NEW: Location field has a "🎯 Use GPS" button**
  - Click → browser gets GPS coords → reverse-geocoded to readable address
  - Coords stored in `location: { address, lat, lng }` inside the request
  - Without GPS, driver can type an address (no coords → fallback: broadcasts to all mechanics)
- Hits **"Post Request Now"**

---

### ─── GEO-FILTERED MATCHING ─────────────────────────────────────────

**Step 4 — Server calculates who gets notified**

In `routes/requests.js → POST /`:
1. Driver submits with `lat` and `lng`
2. Server queries all **available mechanics** who have `workshopLocation.lat` and `workshopLocation.lng` set
3. For each mechanic, runs **Haversine distance formula**:
   ```
   distance = haversineKm(driver.lat, driver.lng, mechanic.workshopLat, mechanic.workshopLng)
   ```
4. If `distance <= 10 km`:
   - Looks up the mechanic's current **socketId** from `mechanicSocketMap`
   - Emits `new_request` **directly to that socket only** — with `distanceKm` attached
5. Mechanics outside 10 km receive **nothing**

If driver has no GPS coords → falls back to broadcasting to all mechanics (graceful degradation).

**Step 5 — Mechanic Sees the Job**
- The request appears in their Live Requests feed **instantly** (Socket.IO)
- Each card shows a **"📍 X km away"** blue badge
- Jobs are sorted: **urgency first** (Critical → High → Medium → Low), then **distance** (closest first)
- If mechanic has no workshop coords set, they see all requests (fallback behavior)

---

### ─── REST OF FLOW (unchanged) ─────────────────────────────────────

**Step 6 — Mechanic Accepts**
Clicks "Accept Job →" → enters ETA + optional note → confirms.
The job disappears from all other mechanics' feeds.

**Step 7 — Driver Notified Live**
Driver's status tracker jumps from step 1 → step 2. Mechanic card appears with name, specialization, rating, Call button, ETA.

**Step 8 — Mechanic Marks In Progress**
Arrives at scene, clicks "Mark In Progress". Driver tracker advances.

**Step 9 — Job Completed**
Mechanic clicks "Complete Job". Driver gets a rating modal to rate 1–5 stars. Mechanic's rolling average updates.

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/auth/register` | Mechanic requires workshopAddress |
| POST | `/api/auth/login` | |
| GET  | `/api/auth/me` | |
| PUT  | `/api/auth/profile` | Mechanic can update workshopAddress + lat/lng |

### Requests (Driver)
| Method | Endpoint | Notes |
|---|---|---|
| POST  | `/api/requests` | Send `location: { address, lat, lng }` for geo-filtering |
| GET   | `/api/requests/my` | All own requests |
| GET   | `/api/requests/active` | Active request |
| PATCH | `/api/requests/:id/cancel` | |
| PATCH | `/api/requests/:id/rate` | |

### Requests (Mechanic)
| Method | Endpoint | Notes |
|---|---|---|
| GET   | `/api/requests/open` | Returns only requests within 10 km + distanceKm field |
| PATCH | `/api/requests/:id/accept` | |
| PATCH | `/api/requests/:id/progress` | |
| PATCH | `/api/requests/:id/complete` | |
| GET   | `/api/requests/mechanic-active` | |
| GET   | `/api/requests/mechanic-history` | |

### Mechanic
| Method | Endpoint | Notes |
|---|---|---|
| PATCH | `/api/mechanic/availability` | Toggle online/offline |
| GET   | `/api/mechanic/stats` | Job count + avg rating |

---

## ✨ Summary of Changes in This Version

| What | Where | Detail |
|---|---|---|
| `workshopLocation` field | `models/User.js` | `{ address, lat, lng, geo: GeoJSON }` + 2dsphere index |
| `location.geo` field | `models/BreakdownRequest.js` | GeoJSON Point stored with request |
| `buildWorkshopLocation()` | `routes/auth.js` | Helper builds GeoJSON from flat lat/lng |
| Geo-targeted socket emit | `routes/requests.js` | Haversine check → emit only to mechanics in 10 km |
| Distance filter on GET /open | `routes/requests.js` | Returns only nearby requests + `distanceKm` field |
| `mechanicSocketMap` | `backend/index.js` | Maps `userId → socketId` for targeted emitting |
| `register_user` socket event | `useSocket.js` | Client registers role+userId on connect |
| GPS button (workshop) | `AuthPage.jsx` | Nominatim reverse geocode on register |
| GPS button (breakdown) | `DriverDashboard.jsx` | GPS on breakdown location, sends lat/lng |
| Distance badge | `MechanicDashboard.jsx` | "📍 X km away" shown on each job card |
| Workshop location editor | `ProfilePage.jsx` | Mechanic can update workshop location + GPS |

---

## 🔮 Suggested Next Features

1. **Adjustable radius** — Let mechanics set their own service radius (5/10/20/50 km) in profile
2. **Map view** — Leaflet/Google Maps showing breakdown pin and mechanic workshop pin
3. **Live mechanic tracking** — Mechanic shares live GPS after accepting a job
4. **City/state filter** — Coarse filter before Haversine for performance at scale
5. **Razorpay payment** — Charge per completed job
6. **In-app chat** — Socket.IO chat room per request
7. **Push notifications** — Firebase FCM for background alerts
