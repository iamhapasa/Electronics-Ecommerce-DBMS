# Electronics E-Commerce DBMS

A full-stack electronics e-commerce website built using React, Flask, and MySQL. The project includes product browsing, search, filtering, authentication, cart and checkout functionality, inventory management, product recommendations, and an admin dashboard.

## Technology Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- Backend: Python, Flask, Flask-CORS
- Database: MySQL
- Data Analysis: Pandas, NumPy, Apriori algorithm
- Database Driver: PyMySQL

## Features

- Browse electronics products
- Search and filter products
- View product details
- Add products to cart
- Checkout workflow
- User registration and login
- Admin authentication
- Inventory management
- Product recommendations
- MySQL database integration
- Local CSV catalog fallback
- Sales and order management

## Project Structure

Electronics-Ecommerce-DBMS/
├── frontend/
│   ├── src/
│   ├── public/
│   ├── scripts/
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── scripts/
├── database/
│   ├── schema.sql
│   └── data.sql
├── .gitignore
└── README.md

## Requirements

- Python 3.10 or newer
- Node.js and npm
- MySQL or XAMPP
- Git

## Database Setup

Start MySQL using XAMPP or MySQL Server.

Create the database:

CREATE DATABASE ecommerce_db;

Import the database schema:

mysql -u root -p ecommerce_db < database/schema.sql

Import the sample data:

mysql -u root -p ecommerce_db < database/data.sql

Update the backend database settings if your MySQL username, password, host, or database name is different.

## Backend Setup

Open a terminal in the project root:

cd backend

Create a virtual environment:

python -m venv venv

Activate the virtual environment on Windows:

venv\Scripts\activate

Install the dependencies:

pip install -r requirements.txt

Start the Flask backend:

python app.py

The backend API runs at:

http://localhost:5000

## Frontend Setup

Open another terminal:

cd frontend

Install the dependencies:

npm install

Start the development server:

npm run dev

Open the local URL shown by Vite, usually:

http://localhost:5173

## Build the Frontend

cd frontend
npm run build

## Important Notes

- Do not upload passwords, API keys, .env files, or private credentials.
- Do not upload node_modules, dist, tmp, or cache folders.
- Make sure the Flask backend and MySQL database are running before using database features.
- The frontend can use local CSV data when the backend database is unavailable.

## Author

Harsh Patel
