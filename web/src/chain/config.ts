export const CHAIN_ID = import.meta.env.VITE_CHAIN_ID ?? "onyx-1"
export const CHAIN_NAME = "Gno.land Onyx testnet"
export const RPC_URL = import.meta.env.VITE_RPC_URL ?? "https://rpc.onyx.testnets.gno.land:443"
export const GNOWEB_URL = import.meta.env.VITE_GNOWEB_URL ?? "https://onyx.testnets.gno.land"
export const REALM = import.meta.env.VITE_REALM ?? "gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7"
export const REPO_URL = import.meta.env.VITE_REPO_URL ?? "https://github.com/imbanytuidoter/hobwit"
export const RECEIPT_PKG = "gno.land/p/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/receipt/v1"
export const GAS_PRICE_PER_1000 = 1
export const UGNOT = 1_000_000

export const realmUrl = (suffix = "") => `${GNOWEB_URL}/${REALM.replace(/^gno\.land\//, "")}${suffix}`
export const sourceUrl = (file: string) => realmUrl(`$source&file=${file}`)
