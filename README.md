# TerrainRoute

A campus route finder for **NIT Hamirpur** that factors in elevation, crowd levels, and blocked roads—not just shortest distance. I built this to take A* and Dijkstra off textbook grids and run them on real OpenStreetMap road data with actual terrain elevation.

## What's Inside

* **Algorithms written from scratch:** Custom Binary Min-Heap (`MinHeap.js`), A\* with a Haversine heuristic, Dijkstra's algorithm, and a 2nd-best detour finder in plain JavaScript—no external routing or priority-queue libraries.
* **Real OSM data + manual campus fixes:** A Node script (`scripts/fetchCampusOsm.js`) pulls the campus road/footpath network from OpenStreetMap (v0.6) and fetches elevation from Copernicus DEM. Since OSM misses real student shortcuts and building locations, I layered in **24 landmarks**, **13 academic departments**, and verified hostel connectors (like the Gate 2–Himadri–Himgiri–Udaygiri paths).
* **Accurate building entrances:** Rather than snapping buildings diagonally to the nearest road corner, Central Block access projects at 90° onto the actual adjacent road and splits the edge mid-segment so routes turn cleanly without backtracking.
* **4 routing modes & live roadblocks:** Switch between **Balanced**, **Shortest Distance**, **Least Climb**, and **Lowest Crowd**, or click any road segment to block it and recalculate the route on the fly.
* **Fast map rendering:** Uses Leaflet's Canvas renderer (`L.canvas`) with **Dark**, **Streets**, and **Satellite** themes so toggling roadblocks and updating routes stays smooth.

## Under the Hood

* **Binary Min-Heap:** `O(log V)` push/pop with built-in swap counters for telemetry.
* **Dijkstra & A*:** `O((V + E) log V)` time, `O(V + E)` space.
* **Why A\* stays optimal here:** Every cost mode guarantees `edgeCost >= geodesicDistance`, which keeps straight-line Haversine distance admissible. A\* returns the exact same optimal cost as Dijkstra while popping fewer junctions.

## Tech Stack

React, Vite, Tailwind CSS, Leaflet (`L.canvas`), Lucide Icons, OpenStreetMap API v0.6, Copernicus DEM.

## Project Layout

```text
terrain-route/
├── scripts/fetchCampusOsm.js      # Fetches OSM roads + DEM elevation data
├── src/
│   ├── components/GraphCanvas.jsx # Leaflet Canvas map & interactive layers
│   ├── data/
│   │   ├── campusGraph.js         # Departments, 90° edge splitting, & shortcuts
│   │   └── osmCampusData.json     # Saved NIT Hamirpur graph snapshot
│   ├── dsa/
│   │   ├── MinHeap.js             # Custom min-heap priority queue
│   │   └── pathfinder.js          # A*, Dijkstra, edge weights, & detours
│   └── App.jsx
```

## Run Locally

```bash
git clone https://github.com/tanmayakaushal-hub/terrain-route.git
cd terrain-route
npm install
npm run lint && npm run dev
```

To re-fetch fresh OSM & elevation data:
```bash
node scripts/fetchCampusOsm.js
```
