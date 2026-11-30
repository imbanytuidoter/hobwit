set -u
export PATH=${GNO_BIN:-$HOME/opt/gnobin}:$PATH
K=${HM_KEYS:-$HOME/.config/hungry-minds-gno}
A=g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2
R=https://rpc.onyx.testnets.gno.land:443
RECEIPT=gno.land/p/$A/receipt/v1
REALM=gno.land/r/$A/hungryminds/v7
GLOSSY=gno.land/p/$A/glossy/v0
GNOME=gno.land/p/$A/gnome/v0
ROOT=$(cd "$(dirname "$0")/../gno" && pwd)
tx() { gnokey maketx "$@" -gas-fee $(( ${G:-60000000} / 1000 ))ugnot -gas-wanted ${G:-60000000} -broadcast -chainid onyx-1 -remote $R -insecure-password-stdin -home $K/gnokey deploy < $K/deploy.password 2>&1 | grep -E "^(OK|ERROR|DATA|GAS USED|STORAGE DELTA|STORAGE FEE|TOTAL TX COST|TX HASH|INFO)|panic|rror" | head -8; }
meta() { curl -s -m 20 -G "$R/abci_query" --data-urlencode 'path="vm/qpkgmeta_json"' --data-urlencode "data=$(printf %s "$1" | base64 -w0)" | python3 -I -c 'import json,sys,base64;r=json.load(sys.stdin)["result"]["response"]["ResponseBase"];print(base64.b64decode(r["Data"]).decode()[:300] if r.get("Data") else r.get("Log"))'; }
