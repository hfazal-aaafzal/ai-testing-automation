# AI-Powered Assessment & Real-Time Exam Proctoring System

An end-to-end full-stack educational platform built with **FastAPI**, **React (Vite)**, and **Google Gemini 2.5 Flash API**. The system generates multi-step, grade-appropriate assessment papers while analyzing real-time student telemetry logs for exam proctoring.

---

## 🌟 Key Features

* **AI Exam Generation:** Generates multi-step, topic-balanced assessment papers without question repetition using Gemini AI.
* **Real-Time AI Proctoring:** Analyzes browser telemetry logs (tab switching, exit fullscreen, multiple faces) to assess exam integrity risk levels (`Low`, `Medium`, `High`).
* **SQLite Persistence:** Automatically saves generated exam papers and proctoring evaluation logs.
* **Interactive Frontend:** Responsive UI built with React and Vite.

---

## 🛠️ Tech Stack

* **Backend:** Python, FastAPI, Uvicorn, SQLite, Pydantic
* **AI Engine:** Google Gemini API (`google-genai` SDK, `gemini-2.5-flash`)
* **Frontend:** React, Vite, JavaScript, CSS3
* **Environment Management:** `python-dotenv`

---

## 🚀 Local Development Setup

### Prerequisites
* Python 3.10+
* Node.js v18+
* Google Gemini API Key

### 1. Backend Setup (FastAPI)
```bash
# Clone the repository
git clone [https://github.com/hfazal-aaafzal/ai-testing-automation.git](https://github.com/hfazal-aaafzal/ai-testing-automation.git)
cd ai-testing-automation

# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1  # On Windows

# Install Python dependencies
pip install -r requirements.txt

# Set up environment variables
# Create a .env file in the root directory and add:
# GEMINI_API_KEY="your_actual_gemini_api_key"

# Run FastAPI backend
uvicorn main:app --reload --port 8000