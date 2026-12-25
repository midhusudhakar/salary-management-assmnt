.DEFAULT_GOAL := help
.PHONY: help setup build dev restart logs psql test typecheck down clean

DEV := docker compose

help: ## Show all commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

setup: ## Install Docker, Node.js and the project's packages where missing
	./scripts/setup.sh

build: ## Build the image
	$(DEV) build

dev: ## Build and start for development, with live reload
	$(DEV) up -d --build --wait
	@echo "API is ready on http://localhost:4000"

restart: ## Restart the container and keep the data
	$(DEV) restart

logs: ## Follow the logs
	$(DEV) logs -f

psql: ## Open the database
	$(DEV) exec app psql

test: ## Run the unit tests in the container
	$(DEV) exec -T app npm test -w api

typecheck: ## Check the types in the code
	npm run typecheck -w api

down: ## Stop everything and keep the data
	$(DEV) down

clean: ## Stop everything and DELETE all data
	$(DEV) down -v
