NODE18_NPM := npx -y -p node@18 -p npm@10 npm

.PHONY: server-install server-compile server-test server-test-upstream play-install play-build-local play-smoke-local outer-build outer-serve

server-install:
	$(NODE18_NPM) --prefix ptcg-server install

server-compile:
	$(NODE18_NPM) --prefix ptcg-server run compile

server-test:
	cd ptcg-server && npx -y -p node@18 -p npm@10 npm exec -- jasmine-ts "src/game/serializer/prompt-roundtrip.spec.ts" "src/game/serializer/state-roundtrip.spec.ts" "src/browser-independence.spec.ts"

server-test-upstream:
	node -e "const fs=require('fs'); for (const p of ['ptcg-server/.nyc_output','ptcg-server/node_modules/.cache/nyc']) { fs.rmSync(p,{ recursive:true, force:true, maxRetries:5, retryDelay:100 }); }"
	NODE_OPTIONS="--max-old-space-size=4096" $(NODE18_NPM) --prefix ptcg-server run test

play-install:
	$(NODE18_NPM) --prefix ptcg-play install

play-build-local:
	$(NODE18_NPM) --prefix ptcg-play run build:local

play-smoke-local:
	timeout 320s bash -lc 'npx -y playwright install chromium >/dev/null && $(NODE18_NPM) --prefix ptcg-play run start:local -- --host 127.0.0.1 --port 4200 > idg_mds/play-smoke.log 2>&1 & srv=$$!; sleep 35; npx -y playwright screenshot --timeout=60000 --wait-for-timeout=3000 "http://127.0.0.1:4200/?transport=local" idg_mds/play-smoke-local.png; code=$$?; kill $$srv 2>/dev/null || true; wait $$srv 2>/dev/null || true; exit $$code'

# Build simulator and copy to outer project for embedding
outer-build: play-build-local
	rm -rf idg_outer/simulator
	cp -r ptcg-play/dist/ptcg-play idg_outer/simulator
	sed -i 's|<base href="/">|<base href="/simulator/">|' idg_outer/simulator/index.html
	@echo "Simulator built and copied to idg_outer/simulator/"

# Serve outer project with embedded simulator (uses port 8080 by default)
outer-serve:
	@echo "Serving outer project at http://localhost:8080"
	@echo "Press Ctrl+C to stop"
	python3 idg_outer/serve.py 8080
