import os
import json
import sqlite3
import difflib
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
    subject: str = Field(..., example="Mathematics")
    class_level: str = Field(..., example="Grade 6")
    num_questions: int = Field(default=3, ge=1, le=100)   # was le=20 -- raised so large requests don't force frontend looping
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
# 4. QUESTION GENERATION HELPERS (dedup + difficulty anchoring)
# ---------------------------------------------------------
def _normalize(text: str) -> str:
    """Strips punctuation/casing/whitespace so near-identical questions match."""
    return "".join(ch.lower() for ch in text if ch.isalnum() or ch.isspace()).strip()


def _is_duplicate(candidate: str, existing: List[str], threshold: float = 0.82) -> bool:
    norm_candidate = _normalize(candidate)
    for e in existing:
        if difflib.SequenceMatcher(None, norm_candidate, _normalize(e)).ratio() >= threshold:
            return True
    return False


def _build_prompt(subject: str, class_level: str, question_type: str, count: int,
                   avoid: Optional[List[str]] = None) -> str:
    avoid_block = ""
    if avoid:
        listed = "\n".join(f'- "{q}"' for q in avoid)
        avoid_block = f"""
    Do NOT repeat or closely rephrase any of these already-used questions:
    {listed}
    """

    return f"""
    You are an elite educational evaluator writing exam questions strictly at the
    {class_level} curriculum level for {subject}.

    HARD REQUIREMENTS:
    - Every question must match the complexity, topics, and vocabulary genuinely
      expected of a {class_level} student -- not easier, not a review of earlier grades.
    - Explicitly avoid content that belongs to lower grade levels (e.g. if this is
      Grade 9 or above, do not include basic percentage arithmetic, single-step
      linear equations, or simple prime-number identification -- those are
      Grade 5-7 level, not {class_level}).
    - Cover a spread of different subtopics within {subject} for {class_level} --
      do not cluster all questions around one easy trick.
    - Each question must be meaningfully different from every other question in
      this set, not just a number swapped in the same template.

    Total Questions Required: {count}
    Assessment Format Type: {question_type}
    {avoid_block}
    Keep question texts clear and justifications brief.
    """


# ---------------------------------------------------------
# 5. API ENDPOINTS
# ---------------------------------------------------------

@app.post("/api/generate-test", response_model=ExamPaperResponse, status_code=status.HTTP_200_OK)
async def generate_test(payload: GenerateTestRequest):
    json_schema = ExamPaperResponse.model_json_schema()
    accepted: List[BaseQuestion] = []
    accepted_texts: List[str] = []
    max_attempts = 4  # 1 initial pass + up to 3 refill passes for duplicates

    try:
        for attempt in range(max_attempts):
            remaining = payload.num_questions - len(accepted)
            if remaining <= 0:
                break

            # Ask for a small buffer extra on refill passes so removed duplicates don't leave you short
            request_count = remaining + (2 if attempt > 0 else 0)
            prompt = _build_prompt(payload.subject, payload.class_level,
                                    payload.question_type.value, request_count, accepted_texts)

            response = ai_client.models.generate_content(
                model=MODEL_ID,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_json_schema=json_schema,
                    temperature=0.3,
                ),
            )
            batch = ExamPaperResponse.model_validate_json(response.text)

            for q in batch.questions:
                if len(accepted) >= payload.num_questions:
                    break
                if _is_duplicate(q.question_text, accepted_texts):
                    continue
                accepted.append(q)
                accepted_texts.append(q.question_text)

        # Renumber sequentially regardless of which attempt each question came from
        for i, q in enumerate(accepted, start=1):
            q.question_number = i

        validated_data = ExamPaperResponse(
            subject=payload.subject, class_level=payload.class_level, questions=accepted
        )

        if len(accepted) < payload.num_questions:
            # Be honest rather than silently returning fewer than requested
            print(f"WARNING: only produced {len(accepted)}/{payload.num_questions} "
                  f"unique questions after {max_attempts} attempts.")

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
                len(accepted),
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
    You are an expert, automated AI Exam Integrity Proctor. Evaluate this real-time client event log payload:
    STUDENT ID: {payload.student_id}
    EXAM SESSION: {payload.exam_id}
    LOG TRACKS:
    {serialized_logs}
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