#!/bin/sh
# Setzt eine neue Versionsnummer für alle eigenen Dateien (gegen alte Caches). Aufruf: sh tools/version.sh 15
V=$1; cd "$(dirname "$0")/.."
sed -i -E "s/const CACHE = 'bernd-v[0-9]+'/const CACHE = 'bernd-v$V'/" sw.js
sed -i -E "s#(js/app\.js|css/app\.css)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html
for f in js/*.js; do sed -i -E "s#from '(\./[a-z0-9-]+\.js|\.\./config\.js)(\?v=[0-9]+)?'#from '\1?v=$V'#g" "$f"; done
sed -i -E "s/export const APP_VERSION = [0-9]+/export const APP_VERSION = $V/" js/data.js
