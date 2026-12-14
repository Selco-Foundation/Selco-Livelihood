import os
import requests
import sys
import time
import uuid

# Endpoint and headers
url = os.environ.get('ANALYTICS_URL', 'http://im-services-analytics.core:8080/im-services-analytics/v1/user-analytics/_report')
headers = {
    'Content-Type': 'application/json'
}

# Base payload template
base_data = {
    "RequestInfo": {
        "apiId": "im-services-analytics",
        "ver": "1.0",
        "ts": None,  # Will be set to current timestamp
        "action": "_create",
        "did": "cronjob-livelihood-user-analytics-report",
        "key": "cronjob-key",
        "msgId": None,  # Will be set to UUID
        "authToken": "cronjob-token",
        "userInfo": {
            "id": None,
            "uuid": None,  # Will be set to UUID
            "userName": "CRONJOB_LIVELIHOOD_USER_ANALYTICS_REPORT",
            "name": "Cron Job - Livelihood User Analytics Report",
            "mobileNumber": "0000000000",
            "emailId": "cronjob@livelihood.com",
            "locale": "en_IN",
            "type": "SYSTEM",
            "roles": [],
            "active": True,
            "tenantId": "livelihood"
        },
        "plainAccessRequest": {}
    }
}

base_data["RequestInfo"]["ts"] = int(time.time() * 1000)
base_data["RequestInfo"]["msgId"] = str(uuid.uuid4())
base_data["RequestInfo"]["userInfo"]["uuid"] = str(uuid.uuid4())

try:
    print(f"Calling livelihood user analytics report endpoint: {url}")
    response = requests.post(url, headers=headers, json=base_data, timeout=600)
    print(f"Status: {response.status_code}")
    print(f"Response: {len(response.content)} bytes ({response.headers.get('Content-Disposition')})")

    if response.status_code == 200:
        print("Livelihood user analytics report completed successfully")
    else:
        print(f"Livelihood user analytics report returned status {response.status_code}")
        sys.exit(1)

except Exception as e:
    print(f"Error calling livelihood user analytics report endpoint: {e}")
    sys.exit(1)
