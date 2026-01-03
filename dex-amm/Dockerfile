FROM node:18-alpine

# Install dependencies required for native npm modules
RUN apk add --no-cache git python3 make g++

# Set working directory
WORKDIR /app

# Copy package files first (for Docker cache efficiency)
COPY package*.json ./

# Install npm dependencies
RUN npm install

# Copy all project files
COPY . .

# Compile smart contracts
RUN npx hardhat compile

# Default command: run test suite
CMD ["npx", "hardhat", "test"]
