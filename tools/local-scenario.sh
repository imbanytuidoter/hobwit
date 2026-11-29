set -u
S=/tmp/claude-1002/-root/025e1a17-2e17-44e1-80d3-73690967365d/scratchpad
. $S/vec.sh
export PATH=$HOME/opt/gnobin:$PATH
H=$S/gnokeys; R=127.0.0.1:36657; P=gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v3
T1=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5; B=g1k6zae6g6lad8mclls798eegmfdgphakyx5gwax
tx() { local who=$1; shift; printf '\n' | gnokey maketx "$@" -gas-fee 1000000ugnot -gas-wanted 60000000 -broadcast -chainid dev -remote $R -insecure-password-stdin -home $H $who 2>&1 | grep -E "^(OK|ERROR|DATA|GAS USED|STORAGE DELTA|TOTAL TX COST)|panic|Exception|error" | head -6; }
ev() { gnokey query vm/qeval -data "$P.$1" -remote $R 2>&1 | grep -E "^data:" | cut -c1-400; }
echo "== fund buyer";      tx test1 send -to $B -send 50000000ugnot
echo "== set responder";   tx test1 call -pkgpath $P -func SetResponder -args $T1
echo "== set model key";   tx test1 call -pkgpath $P -func SetModelKey -args "$testKey"
echo "== hatch Nova";      tx test1 call -pkgpath $P -func Hatch -args Nova -send 1000000ugnot
echo "== buyer orders a job"; tx buyer call -pkgpath $P -func OrderJob -args 1 -args "who are you?" -send 10000ugnot
echo "== forged delivery (must fail)"; tx test1 call -pkgpath $P -func Deliver -args 1 -args "I am Nova. I eat thoughts." -args "$testResponse" -args "$testSigned" -args "00${testSig:2}"
echo "== real delivery";   tx test1 call -pkgpath $P -func Deliver -args 1 -args "I am Nova. I eat thoughts." -args "$testResponse" -args "$testSigned" -args "$testSig"
echo "== job";  ev "GetJob(1)"
echo "== mind"; ev "GetMind(1)"
echo "== owner lists, buyer buys"; tx test1 call -pkgpath $P -func List -args 1 -args 500000
tx buyer call -pkgpath $P -func Buy -args 1 -send 500000ugnot
echo "== owner now"; ev "OwnerOf(1)"
echo "== render"; gnokey query vm/qrender -data "$P:" -remote $R 2>&1 | sed -n '/^data:/,$p' | head -12
