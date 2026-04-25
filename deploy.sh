#!/bin/bash
# ChainWise Solutions — One-Command Deploy Script
# Usage: bash deploy.sh
# Requires: Node.js 18+, git, netlify-cli, railway CLI

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo "⛓  ChainWise Solutions — Deploy Script"
echo "========================================"
echo ""

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo -e "${RED}✗ Node.js not found. Install from https://nodejs.org${NC}"; exit 1; }
command -v git >/dev/null 2>&1 || { echo -e "${RED}✗ git not found${NC}"; exit 1; }

echo -e "${GREEN}✓ Node.js $(node --version) found${NC}"
echo -e "${GREEN}✓ git $(git --version | awk '{print $3}') found${NC}"

# Install Netlify CLI if needed
if ! command -v netlify &>/dev/null; then
  echo -e "${YELLOW}Installing Netlify CLI...${NC}"
  npm install -g netlify-cli
fi

# Install Railway CLI if needed
if ! command -v railway &>/dev/null; then
  echo -e "${YELLOW}Installing Railway CLI...${NC}"
  npm install -g @railway/cli
fi

echo ""
echo "Step 1/4 — Installing backend dependencies..."
cd backend && npm install && cd ..
echo -e "${GREEN}✓ Backend dependencies installed${NC}"

echo ""
echo "Step 2/4 — Deploying backend to Railway..."
cd backend
railway login
railway up --service chainwise-api
echo -e "${GREEN}✓ Backend deployed to Railway${NC}"
cd ..

echo ""
echo "Step 3/4 — Running database migrations..."
cd backend
railway run npx prisma db push
railway run node prisma/seed.js
echo -e "${GREEN}✓ Database migrated and seeded${NC}"
cd ..

echo ""
echo "Step 4/4 — Deploying website to Netlify..."
netlify login
netlify deploy --prod --dir . --site chainwisesolutions
echo -e "${GREEN}✓ Website deployed to Netlify${NC}"

echo ""
echo "========================================"
echo -e "${GREEN}🎉 ChainWise Solutions is LIVE!${NC}"
echo ""
echo "  🌐 Website:  https://chainwisesolutions.in"
echo "  🖥  Platform: https://chainwisesolutions.in/platform"
echo "  🔌 API:      https://api.chainwisesolutions.in/health"
echo ""
echo "  Demo login:  demo@chainwise.in / demo1234"
echo "========================================"
