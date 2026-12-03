# syntax=docker/dockerfile:1
# wx-component-pro-public 镜像：Astro 静态构建 + nginx。Astro 6 需要 Node 22.12+。
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
