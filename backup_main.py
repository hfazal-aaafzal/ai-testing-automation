import os
from enum import Enum
from typing import List, Optional, Literal
from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from dotenv import load_dotenv

# Load variables from your local .env file
load_dotenv()

# ---------------------------------------------------------
# 1. INITIALIZATION & CONFIGURATION
# ---------------------------------------------------------
app = FastAPI(
    title="AI-Powered Assessment & Proctoring API",
    description="Backend service for question generation and real-time proctoring logs using Gemini.",
    version="1.0.0"
)

try:
    # Explicitly configure a 10-minute timeout using the proper SDK HttpOptions class (value is in milliseconds)
    ai_client = genai.Client(
        http_options=types.HttpOptions(timeout=600000)
    )
except Exception as e:
    raise RuntimeError(f"Failed to initialize Gemini Client. Check your API Key. Error: {e}")

MODEL_ID = "gemini-2.5-flash"

# ---------------------------------------------------------
# 2. DATA SCHEMAS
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
    num_questions: int = Field(default=3, ge=1, le=20)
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
# 3. API ENDPOINTS
# ---------------------------------------------------------

@app.post("/api/generate-test", response_model=ExamPaperResponse, status_code=status.HTTP_200_OK)
async def generate_test(payload: GenerateTestRequest):
    # Performance Optimization: Instructing the model to stay concise so it generates faster and avoids network limits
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
        return ExamPaperResponse.model_validate_json(response.text)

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
        return ProctorAssessmentResponse.model_validate_json(response.text)

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Proctor Core pipeline inference exception: {str(e)}"
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)