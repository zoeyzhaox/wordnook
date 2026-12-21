// An inline two-colour bookplate. The gutter of the book doubles as a gull.
export const bookplate = `<svg viewBox="0 0 48 44" aria-hidden="true">
 <circle cx="26" cy="12" r="9" fill="#ef754c"/>
 <path fill="#fcffff" d="M8 13q9-3 16 6 7-9 16-6v16H8Z"/>
 <path fill="currentColor" d="M2 16q12 0 21 9v16Q14 34 2 34Zm44 0q-12 0-21 9v16q9-7 21-7Z"/>
 <path fill="#449b91" d="M6 10q12 1 18 13-8-8-18-9Zm36 0q-12 1-18 13 8-8 18-9Z"/>
</svg>`;

// Cut marks on the water. Keep the print identical between renders, including
// in the offline file, without storing a raster or requesting a remote asset.
function seaMarks(){
 let seed=163;
 const pick=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
 const layers=['','','',''];
 for(let i=0;i<225;i++){
  const x=pick(800),y=178+pick(126),length=4+pick(11)+pick((y-166)/3);
  layers[pick(4)]+=`M${x} ${y}l${length} -1 -${Math.ceil(length*.6)} 2Z`;
 }
 return ['#ecf5df','#057c81','#b8eeee','#e6f7f1'].map((color,i)=>
  `<path fill="${color}" opacity=".44" d="${layers[i]}"/>`).join('');
}

const pine=`<path d="M0 0l-2-19-8 1 5-6-4 1 5-8-3 1 5-10h-2l5-13 4 15H3l6 11-4-1 6 9-8-1L3 0Z"/>`;
function pines(){
 return [[5,156,1.6],[20,152,1.15],[34,154,1.4],[51,157,.86],[66,160,.58],[76,159,.77],[91,161,.43],[106,168,.43],[116,170,.58],[740,177,.89],[750,174,1.35],[770,172,1.8],[783,165,1.12],[798,164,2.2]]
  .map(([x,y,k])=>`<g transform="translate(${x} ${y}) scale(${k})">${pine}</g>`).join('');
}

// The light, shore and sail are one scalable print. Keep the sky above it
// clear for long headwords and let the answer take its place on reveal.
export const bay = `<svg class="coast" viewBox="0 0 800 304" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="dawn" x2="0" y2="1">
   <stop stop-color="#e5f3f1"/><stop offset=".56" stop-color="#fff1d3"/>
  </linearGradient>
  <linearGradient id="bay" x2=".1" y2="1">
   <stop stop-color="#93d6cd"/><stop offset="1" stop-color="#268e91"/>
  </linearGradient>
 </defs>
 <path fill="url(#dawn)" d="M0 0h800v184H0Z"/>
 <circle cx="308" cy="125" r="43" fill="#ff8655"/>
 <g fill="#fffdf0">
  <path d="M0 80h21q33-15 57-8 30-20 62-8 26-3 45 9l75 6-70 3 9 3-39 1-55-3H0Z"/>
  <path d="M128 49l76-3 39 4h-79Zm236 42 49-5 22-8 18 1q27-17 58-7 20-6 36 2 22-2 47 10l53 4-109 4-60-4-45 4Z"/>
  <path d="M303 111l66-3 29 3-58 2Zm380-58 80-7 37 2v5l-28 3Zm-438 87 52-3 11 2-24 2Z"/>
 </g>
 <g fill="#204b54">
  <path d="M387 62q12-5 24 0 6-10 23-12-14 5-21 17-11-6-26-5Z"/>
  <path d="M450 38q9-2 17 3 8-5 18-4-12 2-18 8-7-5-17-7Zm45 20q8-4 14-2 4-6 13-7-7 3-12 10-7-2-15-1Z"/>
  <path d="M221 96q10-3 16 1 5-4 14-4-9 2-14 7-5-4-16-4Z"/>
 </g>
 <path fill="#abcfc2" d="M0 105l82 3 44 9 25-1 42 15 17 1 36 15 25 8 18 11 31 8 13 5H0Zm800-21-66 17-27-3-51 12-34 3-37 21-45-3-60 22-39 3-11 6-61 12-18 6h449Z"/>
 <path fill="#70b2ac" d="M0 102l53 8 31 14 25-3 48 15 22 2 61 23 20 4 14 9 22 5H0Zm800 11-96 7-39 5-57 16-21-3-23 3-43 18-31 3-35 10-51 7h396Z"/>
 <path fill="#388c8d" d="M0 113l102 35 23 1 34 9 18 8 28 5 26 8H0Zm800 8-195 32-26 7-12-1-30 12-23 2-12 7h298Z"/>
 <path fill="url(#bay)" d="M0 177h800v127H0Z"/>
 <path fill="#fff0c9" d="M100 176h519l-305 3Zm166 7 76-3 30 3-57 1Zm29 4h43l-9 3h-28Zm-38 7 37-2 12 3h-39Zm27 5h40l-33 3Zm32 6 42-2-9 3Zm-39 8 36-2 18 3-41 1Zm24 8h31l-5 3Zm-47 10 41-2-22 4Zm35 6 25-3 7 4Zm9 14 29-3-13 4Z"/>
 <path fill="#f6a361" d="M273 180h65l-13 2-40 1Zm33 10h50l-36 2Zm-20 6h28l-18 2Zm5 8h31l-18 2Zm18 12 14 2-35 1Zm-10 10 20 1-35 2Z"/>
 <path fill="#167a80" opacity=".55" d="M0 212l97-11 58 2-30 7 88-2-123 17Zm800 1-214 5-147 18 80-2-32 6 127-11 186-2ZM0 268l154-11-46 9 237-10-90 10-72 2-38 6-145 8Zm342 36 42-13 142-21-52-2 195-17 131 53Z"/>
 ${seaMarks()}
 <g fill="#296765">
  ${pines()}
  <path d="M0 117l34 22 25 7 32 6 16 7 13 2 29 13 26 7 18 2-39 6H0Z"/>
 </g>
 <path fill="#155260" d="M0 150l52 10 11 9 26-4 13 5 14 2 17 12 19 4 7 4H0Z"/>
 <path fill="#f2f5dd" d="M0 192l158-1 23 3-128 1Zm163-6h69l-42 2Zm18 31 29-3 45 1-58 3Zm252-11 44-2 22 3Z"/>
 <g transform="translate(398 145)">
  <path fill="#214752" d="M0 0h2v74H0Z"/>
  <path fill="#fffae9" d="M-3 7v59l-40 3Q-18 45-3 7Z"/>
  <path fill="#fa7846" d="M5 17q9 23 26 47l-26 1Z"/>
  <path fill="#174152" d="M-46 72l84-4-12 11h-58Z"/>
  <path fill="#ffeed0" d="M-50 71l88-4-4 4-76 3Zm-18 9 90-1 32 2-83 2Z"/>
  <path fill="#89c6c1" d="M-33 86h53l-20 4-36-2Zm18 7 27 1-44 4Zm3 11h31l-24 3Z"/>
 </g>
 <g transform="translate(648 28)">
  <path fill="#264d54" d="M-2 0h3v16h-3Z"/>
  <path fill="#dc5535" d="M-19 25L-4 12h8l15 13Z"/>
  <path fill="#163e4d" d="M-21 24h42v4h-4v21h-34V28h-4Z"/>
  <path fill="#ffc060" d="M-13 30h5v13h-5Zm8 0H5v13H-5Z"/>
  <path fill="#fffbd6" d="M-4 31h8v11h-8Z"/>
  <path fill="#518087" d="M8 30h5v13H8Z"/>
  <path fill="#fff9dd" d="M-16 53h32l10 96h-52Z"/>
  <path fill="#ed643c" d="M-18 72h36l3 25h-42Zm-5 49h46l3 24h-52Z"/>
  <path fill="#124852" opacity=".4" d="M4 53h12l10 96H4Z"/>
  <path fill="#173e4c" d="M-26 48h52v5l-10 5h-33l-9-6ZM-6 61h5v8h-5Zm0 22h5v9h-5Zm0 23h5v9h-5Zm1 24h9v18h-9Z"/>
  <path fill="none" stroke="#173e4c" stroke-width="2" d="M-25 48V38h50v10m-45 0V38m40 10V38"/>
 </g>
 <path fill="#ffefcb" d="M667 145h54v29h-54Z"/>
 <path fill="#bfddca" d="M705 145l14-14 15 15v27h-29Z"/>
 <path fill="#e05e37" d="M657 147l14-18h50l16 18h-6l-12-13-13 13Z"/>
 <path fill="#1a4a55" d="M678 152h7v10h-7Zm14 0h7v10h-7Zm23 0h8v18h-8Zm-29-28h8v10h-8Z"/>
 <path fill="#88a764" d="M534 196l37-21 21-4 21-12 26 2 20-2 39 7 23-1 15-7 64-10v78Z"/>
 <path fill="#357463" d="M487 224l37-25 18-1 24-15 34-6 33-11 24 5 33 3 43-14 39-3 28-15v103Z"/>
 <path fill="#194858" d="M482 222l23-6 16-17 24 2 22-12 16 2 15-11 26 4 36-13 35 8 17-6 20 9 22-15 46-4v141H482l25-12 12 1 32-22 15-1 22-23 24-3 8-11 31-10-31-4-51 6Z"/>
 <path fill="#407878" d="M493 219l30-19 11 2-16 11 34-5 19-18 12 1-15 10-12 15 26-8-15 11Zm92-9 15-29 18 4-6 9-12 3Zm31-6 23-24 21-8-14 14-3 12Zm32 12 32-34 14-2-17 25Zm-87 80 36-42 36-9-18 18-20 1Zm113-30 40-50 36-15-24 28-28 23Z"/>
 <path fill="#0e3545" d="M505 304l41-19 19-3 3-12 25-17-6 18-34 20 36-4 31-18 18-29 30-14-11 22-25 22 45-11 15-25 15-10-21 43 49-27 17-26 48-31v121Z"/>
 <path fill="#fff8de" d="M461 223l54-2 42 3 46-6-21 7 46-3-60 6Zm49 78 36-26-8 11-20 15Zm-40-63 53-3-27 5ZM22 246l98-4 42 4-119 3Z"/>
 <path fill="#0c4e55" d="M0 198l31 23 45 6 39 26 17-1 16 12 14-1 21 18 41 10 36 13H0Z"/>
 <path fill="#216b64" d="M0 209l52 14 9 15 38 4-19 7 31 5 45 30-43-16-30 3-35-13L0 243Z"/>
 <path fill="#102f40" d="M0 233l54 32 27 12 66 5 36 22H0Z"/>
 <g fill="#408477">
  <path d="M0 262l4-38q7 24 15 31l-1-38q6 27 13 37 6-25 23-29-15 22-16 48l24-17-14 21q26-5 41 1l-38 8Z"/>
  <path d="M58 296q14-12 32-11l-23-21q18 8 32 24 2-18-4-33 9 7 11 30l23-21-17 26 39-6-31 15Z"/>
 </g>
 <path stroke="#86aa72" stroke-width="2.4" fill="none" d="M25 280q3-31-5-45m10 53q6-19 31-38m12 40q-2-24 11-51m-76 55q45-23 104 4"/>
 <path fill="#ff9051" d="M21 240q-11-1-12-10l6 1 1-5 6 5 6-3q1 10-7 12Zm63 5q-7-3-6-10l5 2 4-5 2 4 5-1q-2 10-10 10Z"/>
 <path fill="#f8be5e" d="M55 253l1-11 7 4 6-2q-1 11-14 9Zm50 31q-2-9 2-11l3 3 7-1-1 6Z"/>
 <path fill="#123342" d="M0 269q21 9 46 12l-12 4 11 4 23-3 23 5-16 4 38-2 20 6 38-4 19 9H0Z"/>
</svg>`;
