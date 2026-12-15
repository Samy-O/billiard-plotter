// SVG export for pen plotters: one Inkscape layer per pen, paths in millimetres. Pure, no DOM.

export function r3(v){return String(Math.round(v*1000)/1000);}

/* W, H: page size in mm. layers: [{id, label, color, pen, paths:[{xy, n}]}], xy holding n x,y pairs.
   paper: optional {bgColor, lineColor, pen} to add a background and the page outline on their own layer. */
export function buildSvg({W,H,layers,paper=null}){
  let s='<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'">\n';
  if(paper){
    s+='<g id="paper" inkscape:groupmode="layer" inkscape:label="paper">\n<rect width="'+W+'" height="'+H+'" fill="'+paper.bgColor+'"/>\n<rect x="'+r3(paper.pen/2)+'" y="'+r3(paper.pen/2)+'" width="'+r3(W-paper.pen)+'" height="'+r3(H-paper.pen)+'" fill="none" stroke="'+paper.lineColor+'" stroke-width="'+paper.pen+'"/>\n</g>\n';
  }
  layers.forEach(L=>{
    s+='<g id="'+L.id+'" inkscape:groupmode="layer" inkscape:label="'+L.label+'" fill="none" stroke="'+L.color+'" stroke-width="'+L.pen+'" stroke-linecap="round" stroke-linejoin="round">\n';
    L.paths.forEach(p=>{
      if(p.n<2)return;
      const parts=new Array(p.n);
      for(let i=0;i<p.n;i++)parts[i]=r3(p.xy[2*i])+','+r3(p.xy[2*i+1]);
      s+='<path d="M'+parts.join(' L')+'"/>\n';
    });
    s+='</g>\n';
  });
  return s+'</svg>\n';
}
