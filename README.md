# AI-Assisted Collaborative Bug Reproduction & Intelligent Issue Tracking Platform

A full-stack MERN application designed to streamline software bug reporting, AI-assisted root cause analysis, automated browser reproduction, real-time developer collaboration, and intelligent issue tracking.

## Tech Stack

- **Frontend:** React.js (Vite), Tailwind CSS, Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO
- **Database:** MongoDB (Mongoose)
- **AI Integration:** Google Gemini API (`@google/genai`)
- **Error Monitoring:** Sentry API
- **Repository Integration:** GitHub REST API
- **Authentication:** JWT & bcrypt
- **File & Screenshot Storage:** Cloudinary
- **Browser Automation:** Playwright
- **Email Notifications:** Resend API
- **API Testing:** Postman
- **Deployment:** Vercel (Client) & Render (Server)

## Folder Structure

```text
.
├── .gitignore
├── package.json
├── README.md
├── postman/
│   └── bug-tracker-api.postman_collection.json
├── client/                                 # React.js + Tailwind CSS Frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── api/
│       │   └── axios.js                    # Axios client with JWT auth interceptor
│       ├── context/
│       │   ├── AuthContext.jsx             # Authentication & user session state
│       │   └── SocketContext.jsx           # Socket.IO real-time connection & rooms
│       ├── components/
│       │   ├── common/
│       │   │   ├── Navbar.jsx
│       │   │   ├── Sidebar.jsx
│       │   │   └── ProtectedRoute.jsx
│       │   ├── bugs/
│       │   │   ├── BugCard.jsx
│       │   │   ├── BugForm.jsx
│       │   │   ├── AIAnalysisPanel.jsx
│       │   │   ├── CommentThread.jsx
│       │   │   ├── ReproductionReplayPanel.jsx
│       │   │   └── DebugHistoryTimeline.jsx
│       │   └── integrations/
│       │       ├── SentryEventsPanel.jsx
│       │       └── GitHubLinkPanel.jsx
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── RegisterPage.jsx
│       │   ├── DashboardPage.jsx           # Bug analytics, severity & resolution progress
│       │   ├── BugListPage.jsx
│       │   ├── BugDetailPage.jsx
│       │   ├── CreateBugPage.jsx
│       │   └── SettingsPage.jsx
│       └── utils/
│           └── formatters.js
└── server/                                 # Node.js + Express.js Backend
    ├── package.json
    ├── .env.example
    └── src/
        ├── server.js                       # HTTP & Socket.IO entry point
        ├── app.js                          # Express app configuration & route mounting
        ├── config/
        │   ├── db.js                       # MongoDB connection
        │   ├── cloudinary.js               # Cloudinary SDK configuration
        │   ├── socket.js                   # Socket.IO real-time event handlers
        │   └── env.js                      # Environment variables loader
        ├── models/
        │   ├── User.js                     # User accounts, roles & bcrypt hashing
        │   ├── Bug.js                      # Bug reports, logs, AI analysis & links
        │   ├── Comment.js                  # Collaborative discussion comments
        │   └── DebugHistory.js             # Debugging timeline & audit log
        ├── middleware/
        │   ├── authMiddleware.js           # JWT protection & role checks
        │   ├── uploadMiddleware.js         # Multer upload handling
        │   └── errorMiddleware.js          # Centralized error responses
        ├── services/
        │   ├── geminiService.js            # Google Gemini AI bug analysis & matching
        │   ├── sentryService.js            # Sentry API error events & stack traces
        │   ├── githubService.js            # GitHub REST API issues & PR linking
        │   ├── playwrightService.js        # Automated browser reproduction runner
        │   ├── cloudinaryService.js        # Screenshot & artifact upload helper
        │   └── emailService.js             # Resend API email notifications
        ├── controllers/
        │   ├── authController.js
        │   ├── bugController.js
        │   ├── commentController.js
        │   ├── analyticsController.js
        │   └── integrationController.js
        ├── routes/
        │   ├── authRoutes.js
        │   ├── bugRoutes.js
        │   ├── commentRoutes.js
        │   ├── analyticsRoutes.js
        │   └── integrationRoutes.js
        └── utils/
            └── ApiError.js
```

## Quick Start

1. Configure `server/.env` from `server/.env.example` and `client/.env` from `client/.env.example`.
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Start development servers:
   ```bash
   npm run dev
   ```
