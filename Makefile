.DEFAULT_GOAL := help
.PHONY: help setup dev restart logs psql seed test apitest uitest report typecheck build up up-scaled deploy deploy-stop down clean

export PORT ?= 3000
DEV := docker compose
PROD := docker compose -f compose.prod.yaml
# An empty file that remembers when we last built the image
BUILT := node_modules/.image-built
SCALED := docker compose -f compose.scaled.yaml
LIVE := docker compose -f deploy/compose.yaml
API ?= 2
WORKER ?= 1

help: ## Show all commands
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

setup: ## Install Docker, Node.js and the project's packages where missing
	./scripts/setup.sh

dev: $(BUILT) ## Start for development, with live reload
	$(PROD) down
	$(SCALED) down
	$(DEV) up -d --wait
	@echo "Open http://localhost:3000"

restart: ## Restart the development container and keep the data
	$(DEV) restart
	$(DEV) up -d --wait

logs: ## Follow the development logs
	$(DEV) logs -f

psql: ## Open the development database
	$(DEV) exec app psql

seed: ## Delete all development employees and create 10,000 new ones
	$(DEV) exec -T app npm run seed -w api -- --reset

test: ## Run the unit tests in the development container
	$(DEV) exec -T app npm test -w api

apitest: build ## Build, start, seed, run the API tests and write a report
	./scripts/run-tests.sh api

uitest: build ## The same for the tests in a real browser
	./scripts/run-tests.sh ui

report: ## Open the report of the last test run
	@xdg-open reports/html/index.html 2>/dev/null || open reports/html/index.html

typecheck: ## Check the types in all code
	npm run typecheck -w api
	npm run typecheck -w web
	npm run typecheck --prefix tests

build: ## Build the image, for development and production
	$(DEV) build
	@mkdir -p node_modules && touch $(BUILT)

# Development reads your code directly, so it needs a new image only when one of these files changes.
$(BUILT): Dockerfile package.json package-lock.json $(wildcard apps/*/package.json docker/*)
	$(MAKE) build

up: build ## Build and start in production mode
	$(DEV) down
	$(SCALED) down
	$(PROD) up -d --wait
	@echo "Open http://localhost:$(PORT)"

up-scaled: build ## Start many containers: make up-scaled API=3 WORKER=2
	$(DEV) down
	$(PROD) down
	$(SCALED) up -d --wait --scale api=$(API) --scale worker=$(WORKER)
	@echo "Open http://localhost:$(PORT)"

deploy: build ## Start the live version on this machine and print its public link
	./scripts/deploy.sh

deploy-stop: ## Take the live version offline and keep its data
	$(LIVE) down

down: ## Stop everything except the live version, and keep the data
	$(DEV) down
	$(PROD) down
	$(SCALED) down

clean: ## The same, and DELETE the data
	$(DEV) down -v
	$(PROD) down -v
	$(SCALED) down -v
