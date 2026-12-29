// Keep a performer and the four original clip IDs together even when a
// conversation moves in the playlist. The first fifteen cover every pair.
// The other ten provide alternates without spoken artist names.
import {chats,scenes} from './script.js';

const episodes=[15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,1,3,5,7,8,9,10,11,12,14];
export const bearChats=episodes.map(k=>{
  const first=4*k;
  return [...chats[k],first,first+1,first+2,first+3];
});

// Choices are silent. Each row follows the matching performer's three
// recorded responses, with the last line heard after pressing Continue.
const prompts=[
  ['A ferry with us waving from the deck?', 'Six paws sharing one pencil?', 'A tiny plan for this gallery?'],
  ['A heartbeat under the waves?', 'That click before the ferry horn?', 'Hang on, are you laughing?'],
  ['Where the water can borrow its light.', 'Above the last ferry home.', 'Keep it on your brush. Move it around!'],
  ['Balance the bird on its toes.', 'Give it enormous wings!', 'Give it someone to fly to.'],
  ['Six pairs of ears reflected in the glass.', 'A paw reaching out of a painting.', 'You! Let me hold the camera.'],
  ['A little wave tickling the pier.', 'A line joining all our portraits.', 'Your signature. You always leave it off.']
];

export function bearTalk(i){
  const {open,choices}=scenes[i],start=120+13*i;
  // These recordings omit the name. The host and visitor appear in the UI.
  const greeting=open.replace('{name}, ','').replace(', {name}','').replace(/^\w/,c=>c.toUpperCase());
  return {
    open:[greeting,start],
    choices:choices.map(({reply,end},k)=>({
      label:prompts[i][k],
      reply:[reply,start+1+k*2],
      end:[end,start+2+k*2]
    }))
  };
}
