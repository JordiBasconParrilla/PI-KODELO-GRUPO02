FROM nginx:1.28-alpine
ENV PROXY_DE_CONFIANZA=127.0.0.1 NGINX_ENVSUBST_FILTER=^PROXY_
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY public /usr/share/nginx/html
