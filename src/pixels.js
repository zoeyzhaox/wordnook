// Tiny fixed-grid drawings. Keep each colour in one path so scales stay crisp.
const colors = {
 x:'#201e38', w:'#fffefa', y:'#ffdb59', a:'#e69839', r:'#ff6032', d:'#bf3f2d',
 p:'#a3a1ff', v:'#6553c6', b:'#64c8f3', c:'#b8f4fa', g:'#34aa89', t:'#7ee9b1', l:'#efb8c7'
};

const tiles = {
 cat: [
  '...xx........xx...',
  '...xxx......xxx...',
  '...xxxxxxxxxxxx...',
  '..xxxxxxxxxxxxxx..',
  '..xxxxxxxxxxxxxx..',
  '..xxxyyyxxyyyxxx..',
  'xxxxxyxyxxyxyxxxxx',
  '..xxxyxyxxyxyxxx..',
  'xxxxxyyyxxyyyxxxxx',
  '...xxxxxxxxxxxx...',
  '..x..xxxxxxxx..x..',
  '....rrrddddrrr....',
  '...rrdrrrrrrr.....',
  '..rrr.............'
 ],
 today: [
  '...xxxxxxxxx....',
  '..xwwwwwwwwwx...',
  '..xwxxxxxxwwxxx.',
  '..xwwwwwwwwwxbx.',
  '..xwxxxxwwwwxbx.',
  '..xwwwwwwwwwxbx.',
  '..xwwwwwwwwwxbx.',
  '..xxxxxxxxxxxbx.',
  '....xbbbbbbbbbx.',
  '....xxxxxxxxxxx.'
 ],
 book: [
  '.......xx.......',
  '..xxxxxwwxxxxx..',
  '.xrxxwwxxwwxxrx.',
  'xrxwwwwxxwwwwxrx',
  'xrxwwawxxwawwxrx',
  'xrxwwwwxxwwwwxrx',
  'xrxwaawxxwaawxrx',
  'xrxwwwwxxwwwwxrx',
  'xrxwwwwxxwwwwxrx',
  'xrxxxxxwwxxxxxrx',
  'xrrrrrrxxrrrrrrx',
  '.xxxxxxxxxxxxxx.'
 ],
 game: [
  '..xxxxxxxxxxxx..',
  '.xwwwwwwwwwwwwx.',
  '.xwwxwwwwwwrwwx.',
  'xwwxxxwwwwrwrwwx',
  'xwwwxwwwwwwrwwwx',
  'xwwwwwppppwwwwwx',
  'xpppxxxxxxxxpppx',
  'xppx........xppx',
  '.xx..........xx.'
 ],
 gift: [
  '....xx....xx....',
  '...xyyx..xyyx...',
  '...xyaaxxaayx...',
  '.xxxxxxxxxxxxxx.',
  '.xrrrrxyyxrrrrx.',
  '.xrrrrxyyxrrrrx.',
  '.xxxxxxxxxxxxxx.',
  '..xwrrxyyxrrrx..',
  '..xwrrxyyxrrrx..',
  '..xrrrxyyxrrrx..',
  '..xdddxaaxdddx..',
  '..xxxxxxxxxxxx..'
 ],
 meaning: [
  '....xxxxxxxxxxx.',
  '...xvvvvvvvvvvx.',
  '..xvpppppppppvx.',
  '..xvpppxxxpppvx.',
  '..xvppxwwwxppvx.',
  '..xvppxwxwxppvx.',
  '..xvppxwwwxppvx.',
  '..xvppxwxwxppvx.',
  '..xvppxwxwxppvx.',
  '..xvpppppppppvx.',
  '..xxxxxxxxxxxxx.',
  '..xwwwwwwwwwwwx.',
  '..xpppyyypppppx.',
  '...xxxyryxxxxxx.',
  '......y.y.......'
 ],
 phrase: [
  '...........xx...',
  '..........xrrx..',
  '.........xrrrrx.',
  '........xwwrrrx.',
  '.......xywwwwx..',
  '......xyyywwx...',
  '.....xywyaax....',
  '....xywyaax.....',
  '...xywyaax......',
  '..xwwyaax.......',
  '..xwwwax........',
  '.xxwwxx.........',
  '.xxxx....xxxxxx.',
  '.xx.............'
 ],
 flight: [
  '..............xx',
  '............xxwx',
  '..........xxwwpx',
  '........xxwwwpx.',
  '......xxwwwwvpx.',
  '....xxwwwwpvpx..',
  '..xxwwwwppwvpx..',
  'xxwwwwppwwwwx...',
  '..xxpppwwwwpx...',
  '....xxpwwwpx....',
  '....xvxwwppx....',
  '....xvpxppx.....',
  '....xpx.xpx.....',
  '....xx...x......'
 ],
 fishing: [
  '......xxx.......',
  '.....xrddxx.....',
  '....xxxxxxx...xx',
  '...xwrrwwrrx.xrx',
  '..xwrrwwrrrrxrrx',
  '.xrrrwrrrdrrrdrx',
  '.xrxrrwrrdrxrrdx',
  '.xrrrrwwrrrxrrrx',
  '..xwwwwwwxx.xxrx',
  '...xxxxxx.....xx',
  '....xrdx........',
  '.....xx.........'
 ],
 memory: [
  '..xxxxxxx.......',
  '.xtttttttx......',
  '.xtgggggtx......',
  '.xtgggxxxxxxxx..',
  '.xtggxwwwwwwwwx.',
  '.xtggxwrrwrrwwx.',
  '.xtggxwrrrrrrwx.',
  '.xtggxwrrrrrrwx.',
  '.xtggxwwrrrrwwx.',
  '.xtttxwwwrrwwwx.',
  '..xxxxwwwwwwwwx.',
  '.....xppppppppx.',
  '......xxxxxxxx..'
 ],
 ticket: [
  '.xxxxxxxxxxxxxx.',
  'xyyyayyyyywayyyx',
  'xyyyayyywywayyyx',
  '.xyyayywwwyayyx.',
  '..xyayyywyyayx..',
  '.xyyayyyyyyayyx.',
  'xyyyayyyyyyayyyx',
  'xaaaaaaaaaaaaaax',
  '.xxxxxxxxxxxxxx.'
 ],
};
function draw(rows, cls) {
 const paths={};
 for(const [y,row] of rows.entries()){
  for(const match of row.matchAll(/([a-z])\1*/g)){
   const [run,key]=match;
   paths[key]=(paths[key]||'')+`M${match.index} ${y}h${run.length}v1h-${run.length}z`;
  }
 }
 const layers=Object.entries(paths).map(([k,d])=>`<path fill="${colors[k]}" d="${d}"/>`).join('');
 return `<svg class="pixel pixel-${cls}" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 ${rows[0].length} ${rows.length}">${layers}</svg>`;
}
const sprites=Object.fromEntries(Object.entries(tiles).map(([name,rows])=>[name,draw(rows,name)]));
export const pixel = name=>sprites[name];

// The napping reader sits on the edge of the card, out of the way of long words.
export const reader=`<svg class="reader" viewBox="0 0 84 40" shape-rendering="crispEdges" aria-hidden="true">
 <path fill="#232139" d="M12 36h8v-4h2v-2h26v-2h25v2h3v2h-1v5h3v3H9v-2h3z"/>
 <path fill="#7765d6" d="M35 31h37v2H36v3h38v2H34z"/>
 <path fill="#fffefa" d="M39 33h34v3H39z"/>
 <path fill="#ffcf54" d="M15 35h21v3H15z"/>
 <path fill="#232139" d="M8 29v-2H6v-7h2v-2h4v6h3v-4h3v-3h5v-2h10v1h6v2h3v-7h3v2h2v2h9v-2h2v-2h2v9h2v6h-2v2h-4v2H13v-2z"/>
 <path fill="#393551" d="M17 25v-4h3v-2h4v-2h8v1h-6v2h-4v2h-2v3zM10 23v3h4v1H9v-4z"/>
 <path fill="#ef623c" d="M40 20h2v7h3v2h3v2h-5v-2h-3v-2h-1v-5h1zM39 26v3h-3v2h-7v2h-3v-3h3v-2h5v-2z"/>
 <path fill="#ffdb66" d="M45 23h2v1h3v-1h1v2h-6zM54 23h1v1h3v-1h1v2h-5z"/>
 <path fill="#232139" d="M46 30h6v2h-2v1h-4zM55 30h4v2h-4zM19 30h8v2h-8z"/>
 <path fill="#5442bd" d="M63 11h5v2h-1v1h-1v1h2v2h-5v-2h1v-1h1v-1h-2zM71 2h7v2h-1v1h-1v1h-1v1h-1v1h4v2h-7V8h1V7h1V6h1V5h1V4h-4z"/>
 <path fill="#edac40" d="M22 4h2v3h3v2h-3v3h-2V9h-3V7h3zM9 11h1v2h2v1h-2v2H9v-2H7v-1h2z"/>
</svg>`;
