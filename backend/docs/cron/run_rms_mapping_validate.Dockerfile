FROM python:3.10-slim

# Set working directory
WORKDIR /app

# Install dependencies
RUN pip install requests

# Copy script
COPY run_rms_mapping_validate.py .

# Default entrypoint
ENTRYPOINT ["python", "run_rms_mapping_validate.py"]
