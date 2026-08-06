FROM node:20-alpine AS build

WORKDIR /app

COPY admin-frontend/package.json admin-frontend/package-lock.json* ./
RUN npm install

COPY admin-frontend/ .
RUN npm run build

FROM nginx:1.27-alpine AS runtime

COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx/admin-nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]