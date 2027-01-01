/* LayoutKaro · catalogue
   Laminates, carcass and finish factors, Cutlist Builder item types with quote rates, hardware prices.
   Change prices here; every screen reads them.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const LAMS = [
  {code:'MRK-4401', name:'Frosty White', c:'#EEEAE2'}, {code:'GRN-1220', name:'Walnut Grove', c:'#7A5434'},
  {code:'CNT-509', name:'Slate Grey', c:'#5C6168'}, {code:'MRK-7712', name:'Sage Green', c:'#8FA58A'},
  {code:'ROY-330', name:'Royal Blue Gloss', c:'#2F4A7A'}, {code:'GRN-880', name:'Teak Natural', c:'#A9733C'},
  // Merino: real decor numbers and names (Merino catalogues 2023-2025 / dealer listings). c = approximate screen colour guessed from the decor name, NOT sampled from the sheet: check the shade card.
  // wood: 'v' = grain up and down on doors, 'h' = across
  {code:'21091', name:'Merino Frosty White', c:'#F2F1EC', b:'Merino'}, {code:'21187', name:'Merino Champagne', c:'#E8DDC6', b:'Merino'},
  {code:'21069', name:'Merino Silver Grey', c:'#B9BBBC', b:'Merino'}, {code:'22099', name:'Merino Slate', c:'#5B6066', b:'Merino'},
  {code:'21028', name:'Merino Chocolate', c:'#4A3328', b:'Merino'}, {code:'21066', name:'Merino Black', c:'#1D1D1F', b:'Merino'},
  {code:'14670', name:'Merino Clent Alto Oak', c:'#B89A76', b:'Merino', wood:'v'}, {code:'10523', name:'Merino Tigress Solano Teak', c:'#9C6B40', b:'Merino', wood:'v'},
  {code:'14016', name:'Merino Malmok Natal Walnut', c:'#8A6242', b:'Merino', wood:'v'}, {code:'14662', name:'Merino Titter Walnut', c:'#75503A', b:'Merino', wood:'v'},
  {code:'14477', name:'Merino Columbian Horizontal Walnut', c:'#6A4630', b:'Merino', wood:'h'}, {code:'14675', name:'Merino Ebony Sepia', c:'#3A2C25', b:'Merino', wood:'v'}
];
const CARCASS = {bwp:{n:'BWP Ply 18mm', f:1.0}, hdhmr:{n:'HDHMR 18mm', f:0.95}, mr:{n:'MR Ply 18mm', f:0.9}};
const FINISH = {lam:{n:'Laminate 1mm', f:1.0}, acr:{n:'Acrylic', f:1.2}, pu:{n:'PU paint', f:1.5}};
const TYPES = {
  wardrobe:{cat:'WARDROBES', rate:1000, basis:'front', l:'Wardrobe'}, base:{cat:'KITCHEN CARCASS', rate:1000, basis:'front', l:'Kitchen base'},
  wall:{cat:'WALL UNITS', rate:1000, basis:'front', l:'Wall / overhead unit'}, tv:{cat:'LIVING', rate:1000, basis:'front', l:'TV unit'},
  shoe:{cat:'LIVING', rate:1000, basis:'front', l:'Shoe rack'}, unit:{cat:'STORAGE', rate:1000, basis:'front', l:'Tall unit / shelf'},
  dresser:{cat:'BEDROOM', rate:1000, basis:'front', l:'Dresser'}, side:{cat:'BEDROOM', rate:1000, basis:'front', l:'Side table'},
  mandir:{cat:'POOJA', rate:1000, basis:'front', l:'Mandir'}, study:{cat:'STUDY', rate:1000, basis:'top', l:'Study table'},
  bed:{cat:'BEDS', rate:1000, basis:'top', l:'Bed'}, murphy:{cat:'BEDS', rate:1000, basis:'front', l:'Wall bed'},
  foldtable:{cat:'LIVING', rate:1000, basis:'top', l:'Folding table'}
};
const HW = {hinge:100, slide:3000, channel:500, hyd:3000, handle:100, murphy:15000, fold:2000};
// item: x,y = plan corner (inches); W,H,D mm; face = where the front looks (S -z, N +z, E -x, W +x)
// base units stand: 'floor' (default, no gap), 'legs' (4" legs) or 'skirt' (4" skirting)
const baseMode = it => it.base || (it.skirt ? 'skirt' : 'floor');
const I = (o) => Object.assign({sh:0, shelves:0, dr:0, lam:'MRK-4401', car:'bwp', fin:'lam'}, o);
