# Node Backend Starter

A clean, production-style Node.js backend with Express, Mongoose, JWT auth via httpOnly cookies, Nodemailer, centralized async/error handling, and a neat folder structure.

## Features
- Express + Mongoose
- JWT auth (httpOnly cookies)
- Cookie parser
- Nodemailer (Gmail or SMTP)
- Async handler
- Global error handler with custom `ApiError`
- CORS, Helmet, Morgan
- Environment variables via `.env`

## Folder Structure
```
backend/
  src/
    config/
      db.js
      emailConfig.js
    controllers/
      userController.js
    middlewares/
      asyncHandler.js
      errorMiddleware.js
      authMiddleware.js
    models/
      userModel.js
    routes/
      userRoutes.js
    utils/
      ApiError.js
      generateToken.js
    server.js
    app.js
  .env
  package.json
  README.md
```

## Getting Started
```bash
npm install
npm run dev
# server: http://localhost:5000
```

### API Endpoints
- `POST /api/users/register` { name, email, password }
- `POST /api/users/login` { email, password }
- `POST /api/users/logout` clears auth cookie
- `GET /api/users/me` (protected) returns current user
- `GET /api/health` health check

## Notes
- For Gmail, create an **App Password** and put it in `EMAIL_PASS`.
- Set `FRONTEND_URL` for CORS and cookie credentials if you have a front-end.
