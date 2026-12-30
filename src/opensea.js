// Public PhantaBear ERC-721 collection on Ethereum. Never take a host, path,
// wallet address or other URL component from a gallery manifest.
const collection='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';

export function openSeaItem(series,number){
  if(series!=='PhantaBear'||typeof number!=='string'||!/^(?:0|[1-9][0-9]{0,3}|10000)$/.test(number))return null;
  return collection+number;
}
