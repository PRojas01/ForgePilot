.PHONY: test lint build release docker docker-run clean publish

test:
	npm test

test-all:
	npm test && node tests/web/api.test.js

lint:
	npm run lint

release:
	./scripts/build-release.sh

docker:
	docker build -t forgepilot/forgepilot:latest .

docker-run:
	docker run -p 3000:3000 forgepilot/forgepilot:latest

clean:
	rm -rf release/ forgepilot-v*.tar.gz
	rm -rf web/node_modules
	rm -rf __pycache__ .devcontrol/storage/*.db

publish:
	npm publish

.PHONY: test lint build release docker docker-run clean publish
