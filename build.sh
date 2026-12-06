set -euo pipefail

yarn test:node

yarn run transpile-typescript
yarn run remove-test-file

cp ./package.json ./dist/

cd ./dist/

npm stage publish --access public
cd ..

exit 0
