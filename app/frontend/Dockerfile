# Imagen del frontend de KODELO: Nginx sirviendo los archivos estáticos
FROM nginx:1.28-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/

EXPOSE 80
