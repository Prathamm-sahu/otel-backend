FROM node:18-alpine

#deps
RUN apk add --update python3 make g++ && rm -rf /var/cache/apk/*

# Environment
RUN mkdir -p /home/app
WORKDIR /home/app

# Dependencies
COPY package.json .
COPY yarn.lock .
COPY lerna.json .

COPY packages/api-server /home/app/packages/api-server
COPY packages/common /home/app/packages/common

RUN yarn install

RUN yarn build
