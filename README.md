# AgriAI — AI-Powered Agricultural Platform

> Crop disease detection + farmer social community

## Architecture

```
AgriAi/
├── frontend/          ← React (Vite) — port 5173
│   ├── src/
│   │   ├── context/       AuthContext (Firebase Auth)
│   │   ├── hooks/         useSpeech (Web Speech API)
│   │   ├── services/      firebase.js, api.js (Axios)
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx      Public marketing
│   │   │   ├── AuthPage.jsx         Login / Signup
│   │   │   └── dashboard/
│   │   │       ├── DashboardLayout   Sidebar shell
│   │   │       ├── HomeFeed          Social post feed
│   │   │       ├── UploadPage        Image upload + AI scan
│   │   │       ├── ResultPage        Disease prediction result
│   │   │       ├── ProfilePage       User profile + post grid
│   │   │       └── MapPage           Leaflet disease hotspot map
│   │   └── index.css      Design system tokens
│   └── .env               Firebase + API config
│
├── backend/           ← Flask API — port 5000
│   ├── app.py             Entry point
│   ├── routes/
│   │   ├── health.py      GET  /health
│   │   └── predict.py     POST /predict
│   ├── ml/
│   │   └── model.py       CNN + mock predictor + disease DB
│   ├── utils/
│   │   └── image_processor.py   OpenCV preprocessing
│   └── .env
│
└── README.md
```

## Quick Start

### Frontend
```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Backend
```bash
cd backend
pip install -r requirements.txt
python app.py
# → http://localhost:5000
```

## Firebase Setup (required for auth & social features)

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a project → Add a Web App
3. Enable **Authentication** → Email/Password
4. Create a **Firestore** database (test mode)
5. Enable **Storage**
6. Copy your config values into `frontend/.env`

## Tech Stack

| Layer      | Technology                             |
|------------|----------------------------------------|
| Frontend   | React 18, Vite, React Router 6        |
| Auth/DB    | Firebase Auth, Firestore, Storage      |
| Maps       | Leaflet + React-Leaflet               |
| Voice      | Web Speech API                         |
| HTTP       | Axios                                  |
| Backend    | Python Flask, Flask-CORS               |
| ML         | PyTorch CNN, OpenCV                    |
| Styling    | Vanilla CSS (custom design system)     |

## Features

- 🧠 AI crop disease detection (CNN / mock predictor)
- 📱 Instagram-style social feed with likes, comments, sharing
- 📸 Camera-first upload with drag-and-drop
- 🎙️ Voice input for captions (Web Speech API)
- 🗺️ Leaflet disease hotspot map with region alerts
- 🔐 Firebase Authentication (email/password)
- 💊 Treatment recommendations with severity indicators
- 📍 Location-aware posts and region-based tips
