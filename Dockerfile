FROM node:20-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY public ./public
COPY data ./data
ENV HOST=0.0.0.0
# Platforms assign PORT; 7860 is the Hugging Face Spaces default.
ENV PORT=7860
EXPOSE 7860
CMD ["node", "server.mjs"]
