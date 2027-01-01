/* LayoutKaro · presets
   Modular unit presets (every one is a Cutlist Builder / ASM item), loose furniture, door and window types.
   Shared by the Studio menus, the quote picker and the room right-click menu. My 3D models adds its own group at the top.
   Uses: data/catalogue (I)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// modular units (every one is a Cutlist Builder / ASM item)
const UNIT_PRESETS = [
  ['Kitchen', [
    {name:'Kitchen base run 2.4 m', type:'base', W:2438, H:860, D:600, sh:5, shelves:1, extra:'sink', fin:'acr'},
    {name:'Kitchen base run 1.8 m', type:'base', W:1829, H:860, D:600, sh:2, shelves:1, dr:3, extra:'hob', fin:'acr'},
    {name:'Base · 2 drawers', type:'base', W:600, H:860, D:600, sh:0, dr:2, fin:'acr'},
    {name:'Base · 3 drawers', type:'base', W:600, H:860, D:600, sh:0, dr:3, fin:'acr'},
    {name:'Base · sink unit, 2 doors', type:'base', W:900, H:860, D:600, sh:2, extra:'sink', fin:'acr'},
    {name:'Base · 2 doors', type:'base', W:900, H:860, D:600, sh:2, shelves:1, fin:'acr'},
    {name:'Base · 1 door', type:'base', W:450, H:860, D:600, sh:1, shelves:1, fin:'acr'},
    {name:'Kitchen wall unit 2.4 m', type:'wall', W:2438, H:720, D:330, sh:5, shelves:1, elev:1420, lam:'CNT-509', fin:'acr'},
    {name:'Kitchen loft 2.4 m', type:'wall', W:2438, H:600, D:330, sh:4, shelves:1, elev:2134, lam:'CNT-509'},
    {name:'Tall pantry unit', type:'unit', W:610, H:2134, D:600, sh:2, shelves:5},
    {name:'Tall unit · 1 door', type:'unit', W:450, H:2134, D:600, sh:1, shelves:5}]],
  ['Wardrobes', [
    {name:'Sliding wardrobe 1.8 m', type:'wardrobe', W:1829, H:2134, D:610, sh:2, slide:1, shelves:4, dr:2, lam:'MRK-7712'},
    {name:'Sliding wardrobe 2.4 m + loft', type:'wardrobe', W:2438, H:2134, D:610, sh:2, slide:1, shelves:4, dr:3, loft:600, lam:'MRK-7712'},
    {name:'Hinged wardrobe 3-door', type:'wardrobe', W:1372, H:2134, D:600, sh:3, shelves:4, dr:2, lam:'ROY-330'},
    {name:'Hinged wardrobe 2-door', type:'wardrobe', W:914, H:2134, D:600, sh:2, shelves:4, dr:1, lam:'ROY-330'}]],
  ['Living & dining', [
    {name:'TV unit (wall-hung)', type:'tv', W:1524, H:450, D:400, sh:2, dr:2, elev:400, lam:'GRN-1220', car:'hdhmr'},
    {name:'TV unit with storage', type:'tv', W:1930, H:600, D:400, sh:3, dr:2, elev:300, lam:'GRN-1220', car:'hdhmr'},
    {name:'Crockery unit', type:'unit', W:1219, H:2134, D:406, sh:3, shelves:4, lam:'GRN-1220'},
    {name:'Shoe rack', type:'shoe', W:762, H:915, D:400, sh:2, shelves:4, lam:'GRN-1220', car:'hdhmr'},
    {name:'Shoe rack with seat', type:'shoe', W:914, H:457, D:400, sh:2, shelves:1, lam:'GRN-1220', car:'hdhmr'},
    {name:'Folding wall dining', type:'foldtable', W:1219, H:760, D:152, lam:'GRN-880'},
    {name:'Tall bookshelf', type:'unit', W:864, H:2134, D:305, shelves:6}]],
  ['Bedroom', [
    {name:'Queen bed (box)', type:'bed', W:1524, H:450, D:1905, lam:'GRN-1220'},
    {name:'King bed (hydraulic)', type:'bed', W:1829, H:450, D:1981, hyd:1, lam:'GRN-1220'},
    {name:'4\' bed (box)', type:'bed', W:1219, H:450, D:1905},
    {name:'Single bed', type:'bed', W:914, H:450, D:1905},
    {name:'Queen wall bed', type:'murphy', W:1676, H:2134, D:457, lam:'MRK-7712'},
    {name:'Side table', type:'side', W:457, H:560, D:457, dr:2, lam:'GRN-1220'},
    {name:'Dresser with mirror', type:'dresser', W:1219, H:760, D:457, dr:3, lam:'GRN-1220'},
    {name:'Study table', type:'study', W:914, H:760, D:610, shelves:1, dr:1, car:'hdhmr'},
    {name:'Overhead cabinet', type:'wall', W:1524, H:508, D:305, sh:3, elev:1320, lam:'GRN-1220'}]],
  ['Pooja', [
    {name:'Mandir unit 3\'', type:'mandir', W:990, H:2134, D:457, sh:2, dr:2, lam:'GRN-880', fin:'pu'},
    {name:'Mandir unit 4\'', type:'mandir', W:1219, H:2134, D:457, sh:2, dr:2, lam:'GRN-880', fin:'pu'}]],
  ['Utility & storage', [
    {name:'Utility tall unit', type:'unit', W:1219, H:2134, D:457, sh:3, shelves:5},
    {name:'Storage unit', type:'unit', W:914, H:2134, D:457, sh:2, shelves:5},
    {name:'Loft over door', type:'wall', W:1143, H:560, D:305, sh:2, elev:2184, lam:'MRK-7712'}]]
];
const LOOSE_PRESETS = [
  {name:'3-seater sofa', kind:'sofa', w:84, d:33}, {name:'2-seater sofa', kind:'sofa', w:60, d:33}, {name:'Armchair', kind:'chair', w:30, d:30},
  {name:'Dining table, 4 seats', kind:'dining', w:48, d:30}, {name:'Dining table, 6 seats', kind:'dining', w:72, d:36},
  {name:'Fridge', kind:'fridge', w:30, d:30}, {name:'Washing machine', kind:'washer', w:26, d:26}, {name:'Plant', kind:'plant', w:14, d:14}, {name:'Rug', kind:'rug', w:72, d:48}
];
const DOOR_TYPES = ['door','main','sliding','pocket','french','opening'], WIN_TYPES = ['window','slidewin','vent','bay'];
