FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
# Cette ligne force Docker à ignorer son cache à chaque nouveau build
RUN npm ci
ARG CACHEBUST=1
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80