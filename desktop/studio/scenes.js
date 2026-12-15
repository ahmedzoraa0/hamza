import {worlds} from './worlds.js';

// Tile in CSS pixels. A drawer clips the pattern instead of stretching the drawing.
export function drawWorld(host,id){
  const {path}=worlds.find(w=>w.id===id)||worlds[0];
  host.setAttribute('aria-hidden','true');
  host.innerHTML='<svg width="100%" height="100%"><defs>'+
    '<pattern id="hamzaLines" width="202" height="218" patternUnits="userSpaceOnUse">'+
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+
    '<path transform="translate(28 24) scale(.55)" stroke-width="2.2" d="'+path+'"/>'+
    '<path transform="translate(137 144) scale(.34)" stroke-width="3" opacity=".56" d="'+path+'"/>'+
    '<path stroke-width="1" d="M43 163h8m-4-4v8M162 51h4m-2-2v4"/></g></pattern></defs>'+
    '<rect width="100%" height="100%" fill="url(#hamzaLines)" stroke="none"/></svg>';
}
