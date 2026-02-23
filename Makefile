NODE18_NPM := npx -y -p node@18 -p npm@10 npm

.PHONY: server-install server-compile server-test server-test-upstream play-install play-build-local

server-install:
	$(NODE18_NPM) --prefix ptcg-server install

server-compile:
	$(NODE18_NPM) --prefix ptcg-server run compile

server-test:
	$(NODE18_NPM) --prefix ptcg-server run compile
	cp "ptcg-server/src/sets/index.ts" "ptcg-server/output/sets/index.ts"
	./ptcg-server/node_modules/.bin/jasmine "ptcg-server/output/**/*.spec.js"

server-test-upstream:
	node -e "const fs=require('fs'); for (const p of ['ptcg-server/.nyc_output','ptcg-server/node_modules/.cache/nyc']) { fs.rmSync(p,{ recursive:true, force:true, maxRetries:5, retryDelay:100 }); }"
	$(NODE18_NPM) --prefix ptcg-server run test

play-install:
	$(NODE18_NPM) --prefix ptcg-play install

play-build-local:
	$(NODE18_NPM) --prefix ptcg-play run build:local
