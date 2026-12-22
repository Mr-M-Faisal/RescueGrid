"""Local research service. No model is loaded at startup."""
from fastapi import FastAPI

app = FastAPI(title="RescueGrid research")


@app.get("/health")
def health():
    return {"service": "research", "model_loaded": False}
