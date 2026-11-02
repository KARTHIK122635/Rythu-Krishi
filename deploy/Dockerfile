# Kisan Mitra backend. Build from the repository root:  docker build -f deploy/Dockerfile .
FROM python:3.11-slim
WORKDIR /app/backend
RUN pip install --no-cache-dir "fastapi>=0.110" "uvicorn[standard]>=0.29"
COPY backend/app /app/backend/app
COPY frontend /app/frontend
RUN mkdir -p /app/data
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
