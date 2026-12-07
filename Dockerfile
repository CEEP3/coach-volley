# Coach volley sur le serveur CEEP3 : les fichiers de l'appli servis tels quels (aucune construction).
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html manifest.webmanifest sw.js icon-192.png icon-512.png /srv/
EXPOSE 8080
