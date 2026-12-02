# Frontend

This folder contains the React + Vite frontend for the Electronics E-Commerce project.

## Features

- product browsing
- category filters
- search
- price filtering
- product details modal
- cart and checkout flow
- inventory dashboard
- recommendation display

## Data Source Behavior

The frontend supports two modes:

1. MySQL-backed mode through Flask APIs at `http://localhost:5000`
2. CSV-backed fallback mode using:
   - `/public/data/laptops.csv`
   - `/public/data/keyboard.csv`

If the backend database is empty, the frontend still shows a real local catalog parsed from the CSV files.

## Run

### One-Click Run

From the project root:

- use [START_VOLTSTORE.bat](D:\DBMS Project\C1\START_VOLTSTORE.bat) to launch backend, frontend, and open the browser automatically
- use [STOP_VOLTSTORE.bat](D:\DBMS Project\C1\STOP_VOLTSTORE.bat) to stop backend and frontend

Make sure MySQL is already started in XAMPP before using the launcher.

### Manual Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
