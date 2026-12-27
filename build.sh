set -euo pipefail

yarn test:node

rm -rf ./output/
rm -rf ./dist/

mkdir -p ./output/

yarn run transpile-typescript
yarn run remove-test-file

cp ./package.json ./output/
mv ./dist/ ./output/

cd ./output/

touch ./dist/esm/package.json
echo '{"type":"module"}' > ./dist/esm/package.json

touch ./dist/cjs/package.json
echo '{"type":"commonjs"}' > ./dist/cjs/package.json

npm stage publish --access public
cd ..

exit 0
