// Public PhantaBear ERC-721 collection on Ethereum. Never take a host, path,
// wallet address or other URL component from a gallery manifest.
const collection='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';

export function openSeaItem(series,number){
  if(series!=='PhantaBear'||typeof number!=='string'||!/^(?:0|[1-9][0-9]{0,3}|10000)$/.test(number))return null;
  return collection+number;
}

// A plain item link keeps the offer, its terms and any signature on OpenSea.
export function offerLink(series,number){
  const href=openSeaItem(series,number);
  if(!href)return '';
  return `<a class="openSeaLink offerLink" href="${href}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
    aria-label="Make an offer on OpenSea, PhantaBear #${number} (opens in a new tab)"
    title="Open the item in a new tab and choose Make offer on OpenSea">
    <span>Make an offer on OpenSea</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 18 6M7 6h11v11"/></svg></a>`;
}
