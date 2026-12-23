# syntax=docker/dockerfile:1
# wx-component-pro-public 镜像：Astro 静态构建 + nginx。Astro 6 需要 Node 22.12+。
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG SITE_NAME
ARG SITE_OPERATOR
ARG SITE_ICP
ARG SITE_PUBLIC_URL
ARG SITE_POLICE
ARG SITE_EMAIL
ARG SITE_WECHAT
ARG SITE_QQ
ARG SITE_REQUIRE_CONFIG
RUN npm run build

FROM nginx:1.27-alpine
ENV API_UPSTREAM=http://server:8080
COPY docker/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
