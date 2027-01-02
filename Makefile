COMPOSE := docker compose
MANAGE  := $(COMPOSE) exec django python manage.py

.DEFAULT_GOAL := help
.PHONY: help env build up down restart rebuild logs ps migrations migrate superuser demo test test-frontend lint shell bash psql

help: ## Show this list of commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "} {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example (does not overwrite an existing .env)
	@if [ -f .env ]; then echo ".env already exists, skipping"; else cp .env.example .env && echo "Created .env, now fill in the values"; fi

build: ## Build the Docker images
	$(COMPOSE) build

up: ## Start all services (db, MinIO, Django, frontend) in the background
	$(COMPOSE) up -d

down: ## Stop and remove the containers (DB and MinIO data are kept in volumes)
	$(COMPOSE) down

restart: ## Restart all services
	$(COMPOSE) restart

rebuild: ## Stop old containers, rebuild and start new ones in the background, then follow logs
	$(COMPOSE) down
	$(COMPOSE) up -d --build
	$(COMPOSE) logs -f

logs: ## Follow the logs of all services
	$(COMPOSE) logs -f

ps: ## Show the status of the services
	$(COMPOSE) ps

migrations: ## Create new migrations (needs: make up)
	$(MANAGE) makemigrations

migrate: ## Apply migrations (needs: make up)
	$(MANAGE) migrate

superuser: ## Create an admin user (needs: make up)
	$(MANAGE) createsuperuser

demo: ## Create a demo account (demo / Demo-pass-2026) with four weeks of data (needs: make up)
	$(MANAGE) seed_demo

test: ## Run the backend tests (needs: make up)
	$(MANAGE) test

test-frontend: ## Run the frontend tests (needs Node.js 22+ on this computer, not Docker)
	cd frontend && npm ci --no-audit --no-fund && npx playwright install --only-shell chromium && npm test

lint: ## Run ESLint on the frontend (needs: make up)
	$(COMPOSE) exec frontend npm run lint

shell: ## Open the Django shell (needs: make up)
	$(MANAGE) shell

bash: ## Open a bash shell in the Django container (needs: make up)
	$(COMPOSE) exec django bash

psql: ## Open psql in the database container (needs: make up)
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'
