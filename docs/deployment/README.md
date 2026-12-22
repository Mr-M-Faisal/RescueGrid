# Local operations

Start Docker Desktop with Linux containers. Compose maps loopback ports 5432 and 6379 and maintains two named volumes in Docker's managed storage. The Node processes bind 127.0.0.1 on 3000 and 4000. Port 4301 is the local development stop signal. Keep the same .env when reusing a volume. Changing PostgreSQL environment variables does not rotate credentials in existing data. Never remove volumes to troubleshoot a failed login.

Production builds compile the web app only. For later device tests, use a trusted HTTPS origin and proxy API and Socket.IO on it. Replace local demo sessions, restrict database grants, isolate scenarios and remove seed access before considering hosting. Plan GitHub Actions and CloudPulse monitoring later. No cloud resources or live messaging are required.

Optional research work uses a workspace .venv and services/ai/requirements.txt when needed. No model or map downloads are part of setup.
