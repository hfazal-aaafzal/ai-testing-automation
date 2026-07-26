import os
import json
import sqlite3
from enum import Enum
from typing import List, Optional, Literal
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from dotenv import load_dotenv

# Load local environment variables from your secure .env file
load_dotenv()

DB_PATH = "exam_platform.db"

# ---------------------------------------------------------
# 1. DATABASE & INITIALIZATION UTILITIES
# ---------------------------------------------------------
def init_db():
    """Safely creates the SQLite database and all table structures if they don't exist yet."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Table 1: Store generated exam papers
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS exam_papers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            subject TEXT NOT NULL,
            class_level TEXT NOT NULL,
            num_questions INTEGER NOT NULL,
            question_type TEXT NOT NULL,
            questions_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Table 2: Store real-time proctoring evaluations
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS proctor_evaluations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL,
            exam_id TEXT NOT NULL,
            risk_level TEXT NOT NULL,
            reasoning TEXT NOT NULL,
            action_required TEXT NOT NULL,
            logs_submitted TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    conn.commit()
    conn.close()

# Execute database system setup automatically before app startup
init_db()

app = FastAPI(
    title="AI-Powered Assessment & Proctoring API",
    description="Backend service for question generation and real-time proctoring logs using Gemini.",
    version="1.0.0"
)

# ---------------------------------------------------------
# 2. CORS MIDDLEWARE (FIXES THE FRONTEND FETCH BLOCK)
# ---------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Safely opens the pipeline to allow your local XAMPP page to request data
    allow_credentials=True,
    allow_methods=["*"],  # Allows standard POST, GET, and OPTIONS network requests
    allow_headers=["*"],
)

try:
    # Explicitly configure a high timeout limit (600,000 milliseconds) to prevent network dropping bugs
    ai_client = genai.Client(
        http_options=types.HttpOptions(timeout=600000)
    )
except Exception as e:
    raise RuntimeError(f"Failed to initialize Gemini Client. Check your API Key. Error: {e}")

MODEL_ID = "gemini-2.5-flash"

# ---------------------------------------------------------
# 3. DATA SCHEMAS
# ---------------------------------------------------------
class QuestionType(str, Enum):
    MCQ = "mcq"
    TRUE_FALSE = "true_false"
    SHORT_ANSWER = "short_answer"

class MultipleChoiceOption(BaseModel):
    option_id: str
    option_text: str

class BaseQuestion(BaseModel):
    question_number: int
    question_text: str
    question_type: QuestionType
    options: Optional[List[MultipleChoiceOption]] = None
    correct_answer: str
    justification: str

class ExamPaperResponse(BaseModel):
    subject: str
    class_level: str
    questions: List[BaseQuestion]

class GenerateTestRequest(BaseModel):
    subject: str = Field(default="Mathematics", example="Mathematics")
    class_level: str = Field(default="Grade 10", example="Grade 10")
    num_questions: int = Field(default=10, ge=1, le=50)
    question_type: QuestionType = Field(default=QuestionType.MCQ)

class ProctorLogEvent(BaseModel):
    event_type: Literal["tab_switch", "exit_fullscreen", "copy_paste_detected", "multiple_faces"]
    timestamp_seconds: int
    duration_seconds: Optional[int] = 0

class ProctorEvaluationRequest(BaseModel):
    student_id: str
    exam_id: str
    logs: List[ProctorLogEvent]

class ProctorAssessmentResponse(BaseModel):
    risk_level: Literal["Low", "Medium", "High"]
    reasoning: str
    action_required: Literal["none", "warn_student", "lock_exam"]

# ---------------------------------------------------------
# 4. API ENDPOINTS
# ---------------------------------------------------------

@app.post("/api/generate-test", response_model=ExamPaperResponse, status_code=status.HTTP_200_OK)
async def generate_test(payload: GenerateTestRequest):
    prompt = f"""
    You are an elite educational evaluator. Create an exam assessment matching these constraints:
    - Subject: {payload.subject}
    - Target Cohort / Class Level: {payload.class_level}
    - Total Questions Required: {payload.num_questions}
    - Assessment Format Type: {payload.question_type.value}
    
    Keep the question texts clear and justifications brief to ensure quick delivery.
    """

    json_schema = ExamPaperResponse.model_json_schema()

    try:
        response = ai_client.models.generate_content(
            model=MODEL_ID,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=json_schema, 
                temperature=0.3,
            ),
        )
        
        # Structure and validate incoming data strings
        validated_data = ExamPaperResponse.model_validate_json(response.text)
        
        # --- WRITE RECORD TO SQLITE DATABASE ---
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO exam_papers (subject, class_level, num_questions, question_type, questions_json)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                payload.subject,
                payload.class_level,
                payload.num_questions,
                payload.question_type.value,
                json.dumps(validated_data.model_dump())
            )
        )
        conn.commit()
        conn.close()

        return validated_data

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred during AI content production: {str(e)}"
        )


@app.post("/api/proctor-evaluate", response_model=ProctorAssessmentResponse, status_code=status.HTTP_200_OK)
async def proctor_evaluate(payload: ProctorEvaluationRequest):
    if not payload.logs:
        return ProctorAssessmentResponse(
            risk_level="Low",
            reasoning="No suspicious UI telemetry logs reported.",
            action_required="none"
        )

    serialized_logs = "\n".join([
        f"- Event: {log.event_type} at {log.timestamp_seconds}s (Duration: {log.duration_seconds}s)"
        for log in payload.logs
    ])

   prompt = f"""
            You are a Senior High School Educator creating a high-standard Grade 10 Mathematics Exam.
            
            Subject: {payload.subject}
            Class Level: {payload.class_level}
            Sub-Topic: {module_topic}
            Number of Questions Required: {current_batch_count}

            STRICT ACADEMIC RULES:
            1. Difficulty Level: Questions MUST be strictly Grade 10 level requiring 2 to 3 steps of mathematical working.
               - BANNED: Simple addition/subtraction, basic fraction simplification, 1-step word problems, basic Grade 6/7 geometry.
               - REQUIRED: Problems involving quadratic discriminants, trigonometric identities, coordinate section formulas, or circle/triangle geometric proofs.
            
            ANTI-DUPLICATION RULES:
            1. Every question must have unique numerical values, variable names, and problem contexts.
            2. DO NOT repeat concepts or problem templates similar to these already generated questions:
            {history_context}
            """

    proctor_json_schema = ProctorAssessmentResponse.model_json_schema()

    try:
        response = ai_client.models.generate_content(
            model=MODEL_ID,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=proctor_json_schema,
                temperature=0.1
            )
        )
        
        validated_evaluation = ProctorAssessmentResponse.model_validate_json(response.text)
        
        # --- WRITE EVALUATION TO SQLITE DATABASE ---
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO proctor_evaluations (student_id, exam_id, risk_level, reasoning, action_required, logs_submitted)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.student_id,
                payload.exam_id,
                validated_evaluation.risk_level,
                validated_evaluation.reasoning,
                validated_evaluation.action_required,
                json.dumps([log.model_dump() for log in payload.logs])
            )
        )
        conn.commit()
        conn.close()

        return validated_evaluation

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Proctor Core pipeline inference exception: {str(e)}"
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)