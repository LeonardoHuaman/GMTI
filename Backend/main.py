from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import models
import os

# Create tables on startup
models.create_tables()

from routers import auth, facturas, sunat, metadata

app = FastAPI(title="GMTI API", version="1.0.0")

# CORS Configuration
origins = [
    "http://localhost:3000",
    "https://yourfrontenddomain.com",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Simplified for local dev as requested
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(facturas.router)
app.include_router(sunat.router)
app.include_router(metadata.router)

@app.get("/")
async def root():
    return {"message": "Bienvenido a la API unificada de GMTI"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
