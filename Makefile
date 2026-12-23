MAKEFLAGS += --warn-undefined-variables
SHELL := bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := all
.DELETE_ON_ERROR:
.SUFFIXES:

# include makefiles
export SELF ?= $(MAKE)
PROJECT_PATH ?= $(shell pwd)
include $(PROJECT_PATH)/Makefile.*

REPO_NAME ?= $(shell basename $(CURDIR))

#-------------------------------------------------------------------------------
# lint
#-------------------------------------------------------------------------------

## Lint YAML files
lint/yaml:
	@command -v yamllint > /dev/null 2>&1 || (echo "[ERROR] yamllint is not installed." && exit 1)
	@echo "[INFO] Linting YAML files in '$(REPO_NAME)'."
	@yamllint --strict .
.PHONY: lint/yaml

## Lint and audit GitHub Actions workflows
lint/actions:
	@command -v actionlint > /dev/null 2>&1 || (echo "[ERROR] actionlint is not installed." && exit 1)
	@command -v zizmor > /dev/null 2>&1 || (echo "[ERROR] zizmor is not installed." && exit 1)
	@echo "[INFO] Linting GitHub Actions workflows in '$(REPO_NAME)'."
	@actionlint
	@echo "[INFO] Auditing GitHub Actions workflows in '$(REPO_NAME)'."
	@zizmor .
.PHONY: lint/actions

## Validate skill structure, trigger routing and location placeholders
lint/skills:
	@command -v node > /dev/null 2>&1 || (echo "[ERROR] node is not installed." && exit 1)
	@echo "[INFO] Validating skills in '$(REPO_NAME)'."
	@node scripts/validate-skills.js
	@node scripts/check-location-leaks.js
	@node scripts/run-trigger-evals.js --min-rank1 80
.PHONY: lint/skills

## Validate the plugin manifests (skipped when claude is not installed)
lint/plugin:
	@if command -v claude > /dev/null 2>&1; then \
	    echo "[INFO] Validating plugin manifests in '$(REPO_NAME)'."; \
	    claude plugin validate .; \
	else \
	    echo "[WARN] claude is not installed. Skipping plugin validation."; \
	fi
.PHONY: lint/plugin

## Run all linters
lint: lint/yaml lint/actions lint/skills lint/plugin
.PHONY: lint

#-------------------------------------------------------------------------------
# test
#-------------------------------------------------------------------------------

## Run tests
test:
	@command -v node > /dev/null 2>&1 || (echo "[ERROR] node is not installed." && exit 1)
	@echo "[INFO] Running unit tests in '$(REPO_NAME)'."
	@node --test scripts/*-test.js
.PHONY: test

## Run all linters and tests
all: lint test
.PHONY: all

#-------------------------------------------------------------------------------
# clean
#-------------------------------------------------------------------------------

## Clean everything
clean:
	@echo "[INFO] Nothing to clean."
.PHONY: clean
