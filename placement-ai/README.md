# Placement 360 🎯
### AI-Powered Training & Placement Preparation Platform

Placement 360 is a web-based platform designed to help students prepare for campus placements through AI-powered mock interviews, personalized performance evaluation, skill gap analysis, and learning roadmaps.

The platform aims to make placement preparation more structured, accessible, and data-driven for students and placement departments.

## 🚀 Features

### 👨‍🎓 Student Module
- Secure student registration and login
- Student dashboard with placement preparation statistics
- Student profile management
- Skills and academic information management
- GitHub account connection and evidence-backed repository inventory
- AI-powered mock interviews
- Interview performance evaluation with scores out of 100
- Interview history and previous results
- AI-based skill gap analysis
- Personalized learning roadmap
- Change password functionality

### 🔗 Student Skill Intelligence — Phase 1
- Student-authorized GitHub OAuth connection
- Repository metadata, topics, primary languages and update history
- Language breakdown, README excerpts and root-level project structure for the 50 most recently updated repositories
- Encrypted GitHub access-token storage on the backend
- Student-controlled synchronization and account disconnection

The initial OAuth integration requests access to public repositories only. It does not claim that repository presence or language statistics prove proficiency. Deeper source-code analysis, coding-platform evidence and resume cross-verification remain later phases.

### 🤖 AI Interview System
- Generates interview questions based on role, skills, and difficulty
- Evaluates student answers
- Provides performance scores and feedback
- Helps students identify areas for improvement

### 📊 Skill Gap Analysis
- Analyzes interview performance
- Identifies weak and strong technical areas
- Helps students understand which skills require improvement

### 🗺️ Learning Roadmap
- Provides structured learning recommendations
- Helps students focus on identified skill gaps
- Supports continuous placement preparation

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| Vite | Frontend development and build |
| JavaScript | Application logic |
| CSS | UI styling |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Database |
| Mongoose | Database modeling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Gemini API | AI interview generation and evaluation |
| Python | Future/extended ML analysis integration |

## 📁 Project Structure

```text
placement-ai/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── server.js
│   ├── index.js
│   ├── package.json
│   └── .env.example
│
├── INSTALLATION.md
├── README.md
└── .gitignore
```

## ⚙️ Installation and Setup

For complete installation instructions, prerequisites, environment configuration, and troubleshooting, refer to:

**[INSTALLATION.md](INSTALLATION.md)**

### Quick Start

Clone the repository:

```bash
git clone https://github.com/Lokesh-7630/Placement-360.git
cd Placement-360
```

#### Backend

```bash
cd backend
npm install
```

Configure your environment variables using `.env.example` as a reference.

Start the backend:

```bash
npm start
```

Backend runs on:

`http://localhost:5000`

#### Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on:

`http://localhost:5173`

## 🔐 Environment Variables

Create a `.env` file inside the backend directory.

Required configuration includes:

- `PORT`
- `MONGO_URI`
- `JWT_SECRET`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `GITHUB_OAUTH_CALLBACK_URL`
- `GITHUB_TOKEN_ENCRYPTION_KEY` (64 hexadecimal characters)

Refer to `backend/.env.example` for the sample configuration. For GitHub OAuth setup, create a GitHub OAuth App and set its Authorization callback URL to `https://your-backend-domain/api/integrations/github/callback`. Set the OAuth client ID and secret only in the backend environment. Generate the encryption key with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and store it as `GITHUB_TOKEN_ENCRYPTION_KEY`.

**Never commit real API keys, passwords, or secrets to GitHub.**

## 🎯 Project Objective

Placement 360 aims to bridge the gap between academic learning and industry placement requirements by providing students with an intelligent preparation platform.

It helps students practice interviews, evaluate their readiness, identify skill gaps, and follow a structured improvement path.

## 🔮 Future Enhancements

- Voice-based mock interviews
- Speech-to-text answer processing
- Text-to-speech AI interviewer
- Advanced machine learning-based student performance predictions
- Resume analysis and job-role recommendations
- Placement officer analytics and student progress reports

## 👨‍💻 Developer

Developed as an academic and placement preparation project.

## 📄 License

This project is currently intended for academic and educational purposes.
