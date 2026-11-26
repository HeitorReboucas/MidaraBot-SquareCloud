MAIN=src/index.ts
MEMORY=512
VERSION=recommended
DISPLAY_NAME=Midara Bot
DESCRIPTION=Bot do servidor de RP no Japão moderno (fichas, tickets, aniversários, perfil).
AUTORESTART=true
START=node --env-file-if-exists=.env src/index.ts
SUBDOMAIN=midara-atividades
