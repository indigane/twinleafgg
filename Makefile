NODE18_NPM := npx -y -p node@18 -p npm@10 npm

.PHONY: server-install server-compile server-test play-install play-build-local

server-install:
	$(NODE18_NPM) --prefix ptcg-server install

server-compile:
	$(NODE18_NPM) --prefix ptcg-server run compile

server-test:
	$(NODE18_NPM) --prefix ptcg-server run test

play-install:
	$(NODE18_NPM) --prefix ptcg-play install

play-build-local:
	$(NODE18_NPM) --prefix ptcg-play run build:local
