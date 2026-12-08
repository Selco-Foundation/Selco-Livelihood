# docker build . -f run_rms_pause_expiry.Dockerfile -t selcohub/rms_pause_expiry-lh:<tag>
FROM python:3.10-slim

# Set working directory
WORKDIR /app

# Install dependencies
RUN pip install requests

# Copy script
COPY run_rms_pause_expiry.py .

# Default entrypoint, tenant IDs will be passed as CMD
ENTRYPOINT ["python", "run_rms_pause_expiry.py"]
