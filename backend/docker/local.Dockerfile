# This docker file is used for local development via docker-compose
# Creating image based on official python3 image
FROM python:3.13-slim

# Fix python printing
ENV PYTHONUNBUFFERED 1

COPY requirements.txt ./

RUN pip install --no-cache-dir -r requirements.txt

RUN mkdir /app
WORKDIR /app
ADD ./ /app/