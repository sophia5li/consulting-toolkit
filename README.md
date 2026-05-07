# Consulting Toolkit

A full-stack web application that uses the Claude API to transform raw meeting notes into professional consulting deliverables. Users can generate a RAID log (Risks, Actions, Issues, Decisions), an executive status summary with RAG status, or a formal risk observation memo — each tailored to the appropriate stakeholder audience. The app features a secure Node.js/Express backend that handles all Anthropic API calls server-side to protect the API key, paired with a responsive React frontend where users can preview and download polished, client-ready documents as PDFs.

## Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd consulting-toolkit
   ```

2. **Install backend dependencies**
   ```bash
   cd server
   npm install
   cd ..
   ```

3. **Install frontend dependencies**
   ```bash
   cd client
   npm install
   cd ..
   ```

4. **Add your API key**

   Open `.env` in the project root and replace the placeholder:
   ```
   ANTHROPIC_API_KEY=your_actual_api_key_here
   ```

5. **Start the backend**
   ```bash
   node server/index.js
   ```

6. **Start the frontend** (in a separate terminal)
   ```bash
   cd client
   npm start
   ```

   The app will open at `http://localhost:3000`. The backend runs on `http://localhost:3001`.

## Screenshots

_Add screenshots here after running the app._

## Tech Stack

- **Frontend:** React 18, Tailwind CSS
- **Backend:** Node.js, Express
- **AI:** Anthropic Claude API (`claude-sonnet-4-6`)
- **PDF Generation:** jsPDF, jspdf-autotable
- **Package Manager:** npm
