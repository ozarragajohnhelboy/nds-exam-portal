#!/bin/bash

# Usage: ./smoke-test.sh https://your-frontend-url.a.run.app
URL=$1

if [ -z "$URL" ]; then
    echo "Error: Please provide the Frontend URL."
    echo "Usage: ./smoke-test.sh https://examportal-frontend-xyz.a.run.app"
    exit 1
fi

echo "🚀 Starting Smoke Test for $URL..."
echo "----------------------------------------"

# 1. Test Frontend Availability
echo -n "🔍 Checking Frontend... "
FRONTEND_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$URL")
if [ "$FRONTEND_STATUS" -eq 200 ]; then
    echo "✅ OK (200)"
else
    echo "❌ FAILED (Status: $FRONTEND_STATUS)"
    exit 1
fi

# 2. Test Backend Health (Proxied through Nginx)
echo -n "🔍 Checking Backend Health (/api/health)... "
BACKEND_HEALTH=$(curl -s "$URL/api/health")
HEALTH_STATUS=$(echo $BACKEND_HEALTH | grep -o '"status":"UP"')

if [ "$HEALTH_STATUS" == '"status":"UP"' ]; then
    echo "✅ OK (Backend is UP)"
else
    echo "❌ FAILED"
    echo "Response: $BACKEND_HEALTH"
    exit 1
fi

# 3. Test Static Assets (Nginx config check)
echo -n "🔍 Checking Static Assets... "
ASSET_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$URL/index.html")
if [ "$ASSET_STATUS" -eq 200 ]; then
    echo "✅ OK"
else
    echo "❌ FAILED"
    exit 1
fi

echo "----------------------------------------"
echo "🎉 ALL SYSTEMS NOMINAL. Deployment successful!"