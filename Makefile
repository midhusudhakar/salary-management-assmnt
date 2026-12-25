.DEFAULT_GOAL := help
.PHONY: help setup build dev restart logs psql seed test typecheck down clean

DEV := docker compose

help: ## Show all commands
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

setup: ## Install Docker, Node.js and the project's packages where missing
	./scripts/setup.sh

build: ## Build the image
	$(DEV) build

dev: ## Build and start for development, with live reload
	$(DEV) up -d --build --wait
	@echo "Open http://localhost:3000"

restart: ## Restart the container and keep the data
	$(DEV) restart
	$(DEV) up -d --wait

logs: ## Follow the logs
	$(DEV) logs -f

psql: ## Open the database
	$(DEV) exec app psql

seed: ## Delete all development employees and create 10,000 new ones
	$(DEV) exec -T app npm run seed -w api -- --reset

test: ## Run the unit tests in the container
	$(DEV) exec -T app npm test -w api

typecheck: ## Check the types in all code
	npm run typecheck -w api
	npm run typecheck -w web

down: ## Stop everything and keep the data
	$(DEV) down

clean: ## Stop everything and DELETE all data
	$(DEV) down -v
